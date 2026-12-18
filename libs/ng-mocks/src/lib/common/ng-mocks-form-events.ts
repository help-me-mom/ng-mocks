import { DebugNode, getDebugNode } from '@angular/core';
import { EventManager } from '@angular/platform-browser';

import { Observation, observeNative } from './ng-mocks-form-native';
import { getGlobalState } from './ng-mocks-universe';

export const formEvents = {
  registerOnChange: ['input', 'change'],
  registerOnTouched: ['focus', 'blur'],
};

export interface Listener {
  element: HTMLElement;
  name: string;
}

export type Removers = Map<unknown, (owners: object[], registry?: typeof listeners) => void>;

export const listeners = getGlobalState('forms:listeners', () => new WeakMap<object, Set<Listener>>());
export const setupListeners = getGlobalState('forms:setupListeners', () => new WeakMap<object, Set<Listener>>());
const rendererEvents = getGlobalState('forms:rendererEvents', () => new WeakMap<object, true>());
// An accessor can install a listener on any model write or after the control is enabled.
export const writes = getGlobalState('forms:writes', () => new Set<() => void>());

// View Engine appends the debug entry before it calls EventManager. It leaves
// the same entry in the list after disposal. Use the live registration instead.
export const rememberRendererEvent = (node: DebugNode | null, name: string): void => {
  const events = Object.getOwnPropertyDescriptor(node ?? {}, 'listeners')?.value;
  const event = events?.[events.length - 1];
  if (event?.name === name) {
    rendererEvents.set(event, true);
  }
};

export const isRendererEvent = (event: object): boolean => rendererEvents.has(event);

export const hasRendererListener = (
  accessor: object,
  element: HTMLElement,
  events: string[],
  setup = false,
): boolean | undefined => {
  const entries = (setup ? setupListeners : listeners).get(accessor);
  if (entries) {
    for (const entry of entries) {
      if (entry.element === element && events.indexOf(entry.name) !== -1) {
        return true;
      }
    }
  }
  // A deferred or custom setup can hide a locked registration from the observer.
  return setup && !entries ? undefined : false;
};

const isFormEvent = (name: string) =>
  formEvents.registerOnChange.indexOf(name) !== -1 || formEvents.registerOnTouched.indexOf(name) !== -1;

type ListenerSets = Set<Listener> | Set<Listener>[];

const recordListener = (entries: ListenerSets, entry: Listener, accepted: boolean) => {
  const targets = Array.isArray(entries) ? entries : [entries];
  if (accepted) {
    for (const target of targets) {
      target.add(entry);
    }
  }
  const forget = () => {
    for (const target of targets) {
      target.delete(entry);
    }
  };
  const assign = (owners: object[], registry = listeners) => {
    if (Array.isArray(entries) || !entries.delete(entry)) {
      return;
    }
    targets.length = 0;
    for (const owner of owners) {
      const active = getListeners(owner, registry);
      active.add(entry);
      targets.push(active);
    }
  };
  return { assign, forget, targets, accepted };
};

type ListenerFilter = string[] | (() => boolean);

const recordFormEvent = (entries: ListenerSets, element: HTMLElement, name: string, filter?: ListenerFilter) => {
  if (!isFormEvent(name) || (typeof filter === 'function' && !filter())) {
    return undefined;
  }
  // A focus handler installed by registerOnChange can start listening for edits.
  // Observe its replacements without treating that focus as a touch callback.
  return recordListener(entries, { element, name }, !Array.isArray(filter) || filter.indexOf(name) !== -1);
};

const nativeObservation = (registration: ReturnType<typeof recordListener>, filter?: ListenerFilter): Observation => ({
  forget: registration.forget,
  accepted: registration.accepted,
  listen: (element, name) => {
    const next = recordFormEvent(registration.targets, element, name, filter);
    return next && nativeObservation(next, filter);
  },
});

// Renderer2.listen registrations do not appear in Ivy's DebugElement.listeners.
// Only record events while the accessor itself is running.
export const observeListeners = <T>(
  entries: ListenerSets,
  run: () => T,
  filter?: ListenerFilter,
  removers?: Removers,
): T => {
  const add = EventManager.prototype.addEventListener;
  const record = (element: HTMLElement, name: string) => {
    // A dependency resolved during initialization owns its own renderer listeners.
    return EventManager.prototype.addEventListener === observe
      ? recordFormEvent(entries, element, name, filter)
      : undefined;
  };
  const register: typeof add = function (this: EventManager, ...args) {
    rememberRendererEvent(getDebugNode(args[0]), args[1]);
    const registration = record(args[0], args[1]);
    if (!registration) {
      return add.apply(this, args);
    }
    const { forget, assign, targets } = registration;
    if (args[3]?.once) {
      // The browser removes one-time listeners before invoking their callback.
      const handle = args[2];
      writes.add(forget);
      args[2] = function (this: unknown, ...params: unknown[]) {
        // A saved element can still dispatch a pending event after TestBed resets.
        if (!writes.delete(forget)) {
          return handle.apply(this, params);
        }
        forget();
        // A factory may have assigned this listener to one or more accessors.
        // Keep a synchronous replacement on the same owners.
        return observeListeners(targets, () => handle.apply(this, params), filter);
      };
    }
    const remove = add.apply(this, args);
    const dispose = () => {
      remove();
      writes.delete(forget);
      forget();
    };
    removers?.set(dispose, assign);
    return dispose;
  };
  // Renderer registrations have their own disposal tracking. Record each event only once.
  let renderer = false;
  const observe: typeof add = function (this: EventManager, ...args) {
    renderer = true;
    try {
      return register.apply(this, args);
    } finally {
      renderer = false;
    }
  };
  EventManager.prototype.addEventListener = observe;
  try {
    if (typeof HTMLElement !== 'undefined') {
      return observeNative(
        run,
        (element, name) => {
          const registration = renderer ? undefined : record(element, name);
          if (registration) {
            removers?.set(registration.forget, registration.assign);
            return nativeObservation(registration, filter);
          }
          return undefined;
        },
        writes,
      );
    }
    return run();
  } finally {
    EventManager.prototype.addEventListener = add;
  }
};

export const getListeners = (accessor: object, registry = listeners) => {
  const entries = registry.get(accessor) ?? new Set<Listener>();
  registry.set(accessor, entries);
  return entries;
};
