import { DebugNode, getDebugNode } from '@angular/core';
import { EventManager } from '@angular/platform-browser';

import { observeNative } from './ng-mocks-form-native';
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

const recordListener = (entries: Set<Listener>, entry: Listener) => {
  entries.add(entry);
  let assigned: Set<Listener>[] | undefined;
  const forget = () => {
    entries.delete(entry);
    for (const active of assigned ?? []) {
      active.delete(entry);
    }
  };
  const assign = (owners: object[], registry = listeners) => {
    if (!entries.delete(entry)) {
      return;
    }
    assigned = [];
    for (const owner of owners) {
      const active = getListeners(owner, registry);
      active.add(entry);
      assigned.push(active);
    }
  };
  return { assign, forget };
};

// Renderer2.listen registrations do not appear in Ivy's DebugElement.listeners.
// Only record events while the accessor itself is running.
export const observeListeners = <T>(
  entries: Set<Listener>,
  run: () => T,
  accept?: (name: string) => boolean,
  removers?: Removers,
): T => {
  const add = EventManager.prototype.addEventListener;
  const register: typeof add = function (this: EventManager, ...args) {
    rememberRendererEvent(getDebugNode(args[0]), args[1]);
    // A dependency resolved during initialization owns its own renderer listeners.
    // A blur listener can commit an edit without reporting a touch.
    if ((accept && !accept(args[1])) || EventManager.prototype.addEventListener !== observe) {
      return add.apply(this, args);
    }
    const { forget, assign } = recordListener(entries, { element: args[0], name: args[1] });
    if (args[3]?.once) {
      // The browser removes one-time listeners before invoking their callback.
      const handle = args[2];
      args[2] = function (this: unknown, ...params: unknown[]) {
        forget();
        return handle.apply(this, params);
      };
    }
    const remove = add.apply(this, args);
    const dispose = () => {
      remove();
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
          if (renderer || EventManager.prototype.addEventListener !== observe || (accept && !accept(name))) {
            return undefined;
          }
          if (formEvents.registerOnChange.indexOf(name) === -1 && formEvents.registerOnTouched.indexOf(name) === -1) {
            return undefined;
          }
          const { forget, assign } = recordListener(entries, { element, name });
          removers?.set(forget, assign);
          return forget;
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
