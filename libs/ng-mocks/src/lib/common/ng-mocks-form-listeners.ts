import { DebugNode, getDebugNode, OnChanges, SimpleChanges } from '@angular/core';
import type { ControlValueAccessor, NgControl } from '@angular/forms';
import { EventManager } from '@angular/platform-browser';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import coreForm from './core.form';
import { MockControlValueAccessorProxy } from './mock-control-value-accessor-proxy';
import { getGlobalState } from './ng-mocks-universe';

export const formEvents = {
  registerOnChange: ['input', 'change'],
  registerOnTouched: ['focus', 'blur'],
};

interface Listener {
  element: HTMLElement;
  name: string;
}

const listeners = getGlobalState('forms:listeners', () => new WeakMap<object, Set<Listener>>());
const rendererEvents = getGlobalState('forms:rendererEvents', () => new WeakSet<object>());

// View Engine appends the debug entry before it calls EventManager. It leaves
// the same entry in the list after disposal. Use the live registration instead.
export const rememberRendererEvent = (node: DebugNode | null, name: string): void => {
  const events = Object.getOwnPropertyDescriptor(node ?? {}, 'listeners')?.value;
  const event = events?.[events.length - 1];
  if (event?.name === name) {
    rendererEvents.add(event);
  }
};

export const isRendererEvent = (event: object): boolean => rendererEvents.has(event);

export const hasRendererListener = (accessor: object, element: HTMLElement, events: string[]): boolean => {
  const entries = listeners.get(accessor);
  if (entries) {
    for (const entry of entries) {
      if (entry.element === element && events.indexOf(entry.name) !== -1) {
        return true;
      }
    }
  }
  return false;
};

// Renderer2.listen registrations do not appear in Ivy's DebugElement.listeners.
// Only record events while the accessor itself is running.
const observeListeners = <T>(
  entries: Set<Listener>,
  run: () => T,
  accept?: (name: string) => boolean,
  rearm?: () => void,
): T => {
  const add = EventManager.prototype.addEventListener;
  EventManager.prototype.addEventListener = function (...args) {
    const remove = add.apply(this, args);
    rememberRendererEvent(getDebugNode(args[0]), args[1]);
    // A blur listener can commit an edit without reporting a touch.
    if (accept && !accept(args[1])) {
      return remove;
    }
    const entry = { element: args[0], name: args[1] };
    entries.add(entry);
    return () => {
      remove();
      if (entries.delete(entry)) {
        rearm?.();
      }
    };
  };
  try {
    return run();
  } finally {
    EventManager.prototype.addEventListener = add;
  }
};

const observeRegistration = (
  accessor: Partial<ControlValueAccessor>,
  key: keyof typeof formEvents,
  entries: Set<Listener>,
  previous?: unknown,
) => {
  const own = Object.getOwnPropertyDescriptor(accessor, key);
  const register = helperExtractPropertyDescriptor(accessor, key)?.value;
  if (typeof register !== 'function' || (own && !own.configurable) || (previous && previous !== register)) {
    return;
  }
  coreDefineProperty(
    accessor,
    key,
    function (this: ControlValueAccessor, ...params: unknown[]) {
      // Restore the original method before the application runs. A replacement
      // control reuses this accessor's wiring with a fresh callback.
      if (own) {
        Object.defineProperty(accessor, key, own);
      } else {
        delete accessor[key];
      }
      return observeListeners(
        entries,
        () => register.apply(this, params),
        name => formEvents[key].indexOf(name) !== -1,
        () => {
          // Angular disconnects the old control before it registers the replacement.
          if (Object.isExtensible(accessor)) {
            observeRegistration(accessor, key, entries, register);
          }
        },
      );
    },
    own?.enumerable,
  );
};

const getListeners = (accessor: object) => {
  const entries = listeners.get(accessor) ?? new Set<Listener>();
  listeners.set(accessor, entries);
  return entries;
};

export const observeAccessor = (accessor: ControlValueAccessor | null | undefined) => {
  if (accessor && !(accessor instanceof MockControlValueAccessorProxy) && Object.isExtensible(accessor)) {
    const entries = getListeners(accessor);
    observeRegistration(accessor, 'registerOnChange', entries);
    observeRegistration(accessor, 'registerOnTouched', entries);
  }
};

export const observeCreation = (create: () => object, pending?: Array<{ resolving: boolean }>) => {
  const entries = new Set<Listener>();
  // A constructor dependency can listen on the same element while the factory resolves it.
  const accessor = observeListeners(
    entries,
    create,
    pending &&
      (() => {
        for (const entry of pending) {
          if (entry.resolving) {
            return false;
          }
        }
        return true;
      }),
  );
  if (entries.size > 0) {
    listeners.set(accessor, entries);
  }
  return accessor;
};

export const observeInitialization = (accessor: object, init: () => void) =>
  observeListeners(getListeners(accessor), init);

const observed = new WeakSet<NgControl>();

// NgModel can defer registration until its parent form is ready.
const observeSetup = (changes: OnChanges['ngOnChanges']) =>
  function (this: NgControl, updates: SimpleChanges): void {
    if (updates.form || updates.name || !observed.has(this)) {
      observed.add(this);
      observeAccessor(this.valueAccessor);
    }
    changes.call(this, updates);
  };

export const installFormListeners = () => {
  for (const type of [coreForm.FormControlDirective, coreForm.FormControlName, coreForm.NgModel]) {
    coreDefineProperty(type.prototype, 'ngOnChanges', observeSetup(type.prototype.ngOnChanges));
  }
};
