import coreDefineProperty from './core.define-property';
import { getGlobalState } from './ng-mocks-universe';

type Registration = Parameters<HTMLElement['addEventListener']>;
export interface Observation {
  accepted: boolean;
  forget: () => void;
  listen: Observer;
}
type Observer = (element: HTMLElement, name: string) => Observation | undefined;
interface RegistrationRecord {
  name: string;
  listener: Registration[1];
  capture: boolean;
  forget: () => void;
  observation: Observation;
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

// An accessor can save the method before adding its first listener. Always use the actual receiver.
const interceptRemoval = (target: HTMLElement): (() => void) => {
  const remove = target.removeEventListener;
  return replace(target, 'removeEventListener', function (this: HTMLElement, ...args: Parameters<typeof remove>) {
    remove.apply(this, args);
    registrations.get(this)?.find(args)?.forget();
  });
};

// Keep observing this element until the last registration expires or TestBed resets.
const observeRemoval = (element: HTMLElement) => {
  const active = new Set<RegistrationRecord>();
  const find = ([name, listener, options]: Parameters<HTMLElement['removeEventListener']>) => {
    for (const record of active) {
      if (record.name === name && record.listener === listener && record.capture === captureOf(options)) {
        return record;
      }
    }
    return undefined;
  };
  const state = { active, find, release: interceptRemoval(element) };
  registrations.set(element, state);
  return state;
};

// Several events can stop before their cleanup runs. Share one observer until all have finished.
interface Dispatch {
  observation: Observation;
  finish: () => void;
  reset: Set<() => void>;
}

const dispatches = getGlobalState(
  'forms:dispatches',
  () => new Map<HTMLElement, { events: Map<Event, Dispatch>; release: () => void }>(),
);

// A trigger payload can shadow currentTarget. Read the browser's dispatch state.
const currentTarget = (event: Event): EventTarget | null =>
  Object.getOwnPropertyDescriptor(Event.prototype, 'currentTarget')!.get!.call(event);

// Zone.js can drain microtasks between listeners, while the event is still being dispatched.
// A label click can dispatch a separate change event on its control.
export const finishNativeDispatch = () => {
  for (const { events } of dispatches.values()) {
    for (const [event, dispatch] of events) {
      if (!currentTarget(event)) {
        dispatch.finish();
      }
    }
  }
};

const observeReplacements = (element: HTMLElement, event: Event, dispatch: Dispatch) => {
  let state = dispatches.get(element);
  if (!state) {
    const events = new Map<Event, Dispatch>();
    const add = element.addEventListener;
    const release = replace(element, 'addEventListener', function (this: HTMLElement, ...params: Registration) {
      let current: Dispatch | undefined;
      for (const [active, entry] of events) {
        if (this === element && currentTarget(active) === element) {
          current = entry;
        }
      }
      // The application method can delegate to a saved native method instead of the prototype.
      return current ? register(this, params, add, current.observation.listen, current.reset) : add.apply(this, params);
    });
    state = { events, release };
    dispatches.set(element, state);
  }
  const { events, release } = state;
  events.set(event, dispatch);
  return () => {
    events.delete(event);
    if (events.size === 0) {
      dispatches.delete(element);
      release();
    }
  };
};

// Leave the actual callback in the browser so a saved removeEventListener still matches.
// Watch registrations on its element only while the one-time callback runs.
const observeOnce = (
  element: HTMLElement,
  args: Registration,
  add: HTMLElement['addEventListener'],
  record: RegistrationRecord,
  reset: Set<() => void>,
) => {
  const { name, capture } = record;
  let running: Event | undefined;
  let release: (() => void) | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const finish = (event?: Event) => {
    // A nested dispatch must leave the outer registration observer in place.
    if (event && event !== running) {
      return;
    }
    if (timer !== undefined) {
      clearTimeout(timer);
    }
    element.removeEventListener(name, finish, capture);
    reset.delete(finish);
    release?.();
  };
  const start = (event: Event) => {
    running = event;
    record.forget();
    release = observeReplacements(element, event, { observation: record.observation, finish, reset });
    reset.add(finish);
    // A stopped event can skip finish. Only defer to a timer if Zone.js
    // drains microtasks while the native dispatch is still in progress.
    Promise.resolve().then(() => {
      if (!reset.has(finish)) {
        return;
      }
      if (currentTarget(event)) {
        timer = setTimeout(finish, 0);
      } else {
        finish();
      }
    });
  };
  add.call(element, name, start, capture);
  add.apply(element, args);
  add.call(element, name, finish, capture);
  return () => {
    element.removeEventListener(name, start, capture);
    if (!running) {
      finish();
    }
  };
};

const track = (
  element: HTMLElement,
  args: Registration,
  add: HTMLElement['addEventListener'],
  observation: Observation,
  reset: Set<() => void>,
) => {
  const [name, listener, options] = args;
  const capture = captureOf(options);
  const settings = typeof options === 'object' ? options : undefined;
  const signal = settings?.signal;
  const { active, find, release } = registrations.get(element) ?? observeRemoval(element);
  const existing = find(args);
  if (existing) {
    if (!existing.observation.accepted && observation.accepted) {
      existing.observation = observation;
    } else {
      observation.forget();
    }
    // A saved DOM method can remove a listener without notifying the observer.
    // Let the browser decide whether this registration is a duplicate.
    return add.apply(element, args);
  }
  let cancel: (() => void) | undefined;
  const dispose = () => {
    record.observation.forget();
    active.delete(record);
    reset.delete(dispose);
    signal?.removeEventListener('abort', dispose);
    cancel?.();
    if (active.size === 0) {
      registrations.delete(element);
      release();
    }
  };
  const record = { name, listener, capture, forget: dispose, observation };
  active.add(record);
  reset.add(dispose);
  signal?.addEventListener('abort', dispose);
  if (settings?.once) {
    cancel = observeOnce(element, args, add, record, reset);
  } else {
    add.apply(element, args);
  }
};

const register = (
  element: HTMLElement,
  args: Registration,
  add: HTMLElement['addEventListener'],
  listen: Observer,
  reset: Set<() => void>,
): void => {
  const options = typeof args[2] === 'object' ? args[2] : undefined;
  if (args[1] && !options?.signal?.aborted) {
    const observation = listen(element, args[0]);
    if (observation) {
      return track(element, args, add, observation, reset);
    }
  }
  return add.apply(element, args);
};

export const observeNative = <T>(run: () => T, listen: Observer, reset: Set<() => void>): T => {
  const prototype = HTMLElement.prototype;
  const add = prototype.addEventListener;
  const observe = function (this: HTMLElement, ...args: Registration) {
    return register(this, args, add, listen, reset);
  };
  const release = replace(prototype, 'addEventListener', observe);
  const restore = interceptRemoval(prototype);
  try {
    return run();
  } finally {
    restore();
    release();
  }
};
