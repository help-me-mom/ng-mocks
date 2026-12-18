import coreDefineProperty from './core.define-property';
import { getGlobalState } from './ng-mocks-universe';

type Registration = Parameters<HTMLElement['addEventListener']>;
type Observer = (element: HTMLElement, name: string) => (() => void) | undefined;
interface RegistrationRecord {
  name: string;
  listener: Registration[1];
  capture: boolean;
  forget: () => void;
}

const registrations = getGlobalState(
  'forms:native',
  () => new WeakMap<HTMLElement, ReturnType<typeof observeRemoval>>(),
);

const captureOf = (options?: boolean | EventListenerOptions) =>
  typeof options === 'boolean' ? options : !!options?.capture;

const replace = (target: HTMLElement, key: 'addEventListener' | 'removeEventListener', method: unknown) => {
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  coreDefineProperty(target, key, method);
  return () => {
    if (target[key] === method) {
      if (descriptor) {
        Object.defineProperty(target, key, descriptor);
      } else {
        delete (target as Partial<HTMLElement>)[key];
      }
    }
  };
};

// Keep the original callback and options in the browser. Observe removal only
// on this element, until its last registration expires or TestBed resets.
const observeRemoval = (element: HTMLElement) => {
  const active = new Set<RegistrationRecord>();
  const remove = element.removeEventListener;
  const release = replace(
    element,
    'removeEventListener',
    function (this: HTMLElement, ...args: Parameters<typeof remove>) {
      remove.apply(this, args);
      if (this === element) {
        for (const record of active) {
          if (record.name === args[0] && record.listener === args[1] && record.capture === captureOf(args[2])) {
            record.forget();
          }
        }
      }
    },
  );
  const state = { active, release };
  registrations.set(element, state);
  return state;
};

const track = (
  element: HTMLElement,
  [name, listener, options]: Registration,
  add: HTMLElement['addEventListener'],
  forget: () => void,
  reset: Set<() => void>,
) => {
  const capture = captureOf(options);
  const settings = typeof options === 'object' ? options : undefined;
  const signal = settings?.signal;
  const once = settings?.once;
  const { active, release } = registrations.get(element) ?? observeRemoval(element);
  for (const existing of active) {
    if (existing.name === name && existing.listener === listener && existing.capture === capture) {
      forget();
      return;
    }
  }
  const dispose = () => {
    forget();
    active.delete(record);
    reset.delete(dispose);
    signal?.removeEventListener('abort', dispose);
    if (once) {
      element.removeEventListener(name, dispose, capture);
    }
    if (active.size === 0) {
      registrations.delete(element);
      release();
    }
  };
  const record = { name, listener, capture, forget: dispose };
  active.add(record);
  reset.add(dispose);
  signal?.addEventListener('abort', dispose);
  if (once) {
    // Expire before the original listener can dispatch a second edit.
    add.call(element, name, dispose, capture);
  }
};

export const observeNative = <T>(run: () => T, listen: Observer, reset: Set<() => void>): T => {
  const prototype = HTMLElement.prototype;
  const add = prototype.addEventListener;
  const observe = function (this: HTMLElement, ...args: Registration) {
    const options = typeof args[2] === 'object' ? args[2] : undefined;
    if (args[1] && !options?.signal?.aborted) {
      const forget = listen(this, args[0]);
      if (forget) {
        track(this, args, add, forget, reset);
      }
    }
    return add.apply(this, args);
  };
  const release = replace(prototype, 'addEventListener', observe);
  try {
    return run();
  } finally {
    release();
  }
};
