import coreDefineProperty from './core.define-property';
import { getGlobalState } from './ng-mocks-universe';

type Registration = Parameters<HTMLElement['addEventListener']>;
export interface Observation {
  accepted: boolean;
  claim?: () => void;
  filter?: string[] | (() => boolean);
  owner: object;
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

export const claimNativeListeners = (element: HTMLElement) => {
  for (const record of registrations.get(element)?.active ?? []) {
    record.observation.claim?.();
  }
};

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
  listen: Observer;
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
      return current ? register(this, params, add, current.listen, current.reset) : add.apply(this, params);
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
// Observe new listeners on this element only while the callback runs.
const observeCallback = (
  element: HTMLElement,
  args: Registration,
  add: HTMLElement['addEventListener'],
  record: RegistrationRecord,
  reset: Set<() => void>,
  once: boolean,
) => {
  const { name, capture } = record;
  const pending = new Map<Event, () => void>();
  let removed = false;
  const end = (event: Event) => {
    // A nested dispatch must leave the outer registration observer in place.
    pending.get(event)?.();
  };
  const cleanup = () => {
    if (removed && pending.size === 0) {
      Element.prototype.removeEventListener.call(element, name, end, capture);
    }
  };
  const start = (event: Event) => {
    // A native event can install a replacement before the first helper call.
    record.observation.claim?.();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const finish = () => {
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      pending.delete(event);
      cleanup();
      reset.delete(finish);
      release();
    };
    pending.set(event, finish);
    if (once) {
      record.forget();
    }
    const release = observeReplacements(element, event, { listen: record.observation.listen, finish, reset });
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
  // Only the application callback should pass through a custom element method.
  Element.prototype.addEventListener.call(element, name, start, capture);
  add.apply(element, args);
  Element.prototype.addEventListener.call(element, name, end, capture);
  return () => {
    Element.prototype.removeEventListener.call(element, name, start, capture);
    removed = true;
    cleanup();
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
    const previous = existing.observation;
    if (!previous.accepted && observation.accepted) {
      existing.observation = observation;
    } else {
      observation.forget();
    }
    // Both registration methods on one accessor can use the same DOM callback.
    // The browser runs it once. It can install both edit and touch listeners.
    if (previous.owner === observation.owner && previous.filter !== observation.filter) {
      existing.observation.filter = undefined;
    }
    // A saved DOM method can remove a listener without notifying the observer.
    // Let the browser decide whether this registration is a duplicate.
    return add.apply(element, args);
  }
  const dispose = () => {
    record.observation.forget();
    active.delete(record);
    reset.delete(dispose);
    signal?.removeEventListener('abort', dispose);
    cancel();
    if (active.size === 0) {
      registrations.delete(element);
      release();
    }
  };
  const record = { name, listener, capture, forget: dispose, observation };
  active.add(record);
  reset.add(dispose);
  signal?.addEventListener('abort', dispose);
  const cancel = observeCallback(element, args, add, record, reset, !!settings?.once);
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

// Only track native callbacks that belong to an accessor with pending setup.
export const observeAsyncNative = (
  ownerOf: (element: HTMLElement, callback: Registration[1], options: Registration[2]) => Observer | undefined,
  reset: Set<() => void>,
) => {
  const prototype = HTMLElement.prototype;
  // Do not leave an observer in place of a read-only application method.
  if (Object.getOwnPropertyDescriptor(prototype, 'addEventListener')?.writable === false) {
    return;
  }
  const add = prototype.addEventListener;
  const observe = function (this: HTMLElement, ...args: Registration) {
    const listen = prototype.addEventListener === observe && ownerOf(this, args[1], args[2]);
    return listen ? register(this, args, add, listen, reset) : add.apply(this, args);
  };
  reset.add(replace(prototype, 'addEventListener', observe));
};

export const observeNative = <T>(run: () => T, listen: Observer, reset: Set<() => void>): T => {
  const prototype = HTMLElement.prototype;
  const add = prototype.addEventListener;
  const observe = function (this: HTMLElement, ...args: Registration) {
    return register(this, args, add, listen, reset);
  };
  const release = replace(prototype, 'addEventListener', observe);
  const restore = interceptRemoval(prototype);
  // An output handler can register its own listeners during a native callback.
  // The host's replacement method shadows the prototype observer.
  const active = [];
  for (const { events } of dispatches.values()) {
    for (const dispatch of events.values()) {
      active.push({ dispatch, previous: dispatch.listen });
      dispatch.listen = listen;
    }
  }
  try {
    return run();
  } finally {
    for (const { dispatch, previous } of active) {
      dispatch.listen = previous;
    }
    restore();
    release();
  }
};
