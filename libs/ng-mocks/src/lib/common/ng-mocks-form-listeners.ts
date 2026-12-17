import { DebugNode, getDebugNode, OnChanges, SimpleChanges } from '@angular/core';
import type { ControlValueAccessor, NgControl } from '@angular/forms';
import { EventManager } from '@angular/platform-browser';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import coreForm from './core.form';
import { isReference } from './core.helpers';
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
  const observe: typeof add = function (this: EventManager, ...args) {
    const remove = add.apply(this, args);
    rememberRendererEvent(getDebugNode(args[0]), args[1]);
    // A dependency resolved during initialization owns its own renderer listeners.
    // A blur listener can commit an edit without reporting a touch.
    if ((accept && !accept(args[1])) || EventManager.prototype.addEventListener !== observe) {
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
  EventManager.prototype.addEventListener = observe;
  try {
    return run();
  } finally {
    EventManager.prototype.addEventListener = add;
  }
};

const registrations = new WeakMap<object, { restore: () => void; pending: number }>();

const observeRegistration = (
  accessor: Partial<ControlValueAccessor>,
  key: keyof typeof formEvents,
  entries: Set<Listener>,
  rearm: boolean,
  previous?: unknown,
) => {
  const own = Object.getOwnPropertyDescriptor(accessor, key);
  const register = helperExtractPropertyDescriptor(accessor, key)?.value;
  if (typeof register !== 'function' || (own && !own.configurable) || (previous && previous !== register)) {
    return;
  }
  const queued = registrations.get(register);
  if (queued) {
    // NgForm can enqueue several setups before it registers the first callback.
    queued.pending += 1;
    return;
  }
  const restore = () => {
    if (own) {
      Object.defineProperty(accessor, key, own);
    } else {
      delete accessor[key];
    }
  };
  const registration = { restore, pending: 1 };
  const wrapper = function (this: ControlValueAccessor, ...params: unknown[]) {
    // Restore the original method before the last queued registration runs.
    registration.pending -= 1;
    if (!registration.pending) {
      restore();
    }
    return observeListeners(
      entries,
      () => register.apply(this, params),
      name => formEvents[key].indexOf(name) !== -1,
      () => {
        // Angular disconnects the old control before it registers the replacement.
        if (rearm && Object.isExtensible(accessor)) {
          observeRegistration(accessor, key, entries, rearm, register);
        }
      },
    );
  };
  registrations.set(wrapper, registration);
  coreDefineProperty(accessor, key, wrapper, own?.enumerable);
};

const getListeners = (accessor: object) => {
  const entries = listeners.get(accessor) ?? new Set<Listener>();
  listeners.set(accessor, entries);
  return entries;
};

export const observeAccessor = (accessor: ControlValueAccessor | null | undefined, rearm = true) => {
  if (accessor && !(accessor instanceof MockControlValueAccessorProxy) && Object.isExtensible(accessor)) {
    const entries = getListeners(accessor);
    observeRegistration(accessor, 'registerOnChange', entries, rearm);
    observeRegistration(accessor, 'registerOnTouched', entries, rearm);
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
  if (entries.size > 0 && isReference(accessor)) {
    listeners.set(accessor, entries);
  }
  return accessor;
};

// View Engine resolves useExisting dependencies before calling one factory for the whole list.
export const observeViewFactory = (create: (...args: unknown[]) => object, args: unknown[]) => {
  const entries = new Set<Listener>();
  const result = observeListeners(entries, () => create(...args));
  if (entries.size > 0) {
    for (const accessor of Array.isArray(result) ? result : [result]) {
      if (isReference(accessor) && args.indexOf(accessor) === -1) {
        listeners.set(accessor, entries);
      }
    }
  }
  return result;
};

export const observeInitialization = (accessor: object, init: () => void) =>
  observeListeners(getListeners(accessor), init);

const observed = new WeakSet<NgControl>();

const observeSetup = (changes: OnChanges['ngOnChanges']) =>
  function (this: NgControl, updates: SimpleChanges): void {
    if (!updates.form && observed.has(this)) {
      return changes.call(this, updates);
    }
    observed.add(this);
    const accessor = this.valueAccessor;
    observeAccessor(accessor);
    try {
      changes.call(this, updates);
    } finally {
      // Replacing a FormControl removes both the original listener and Angular's
      // temporary cleanup listener. The second removal can rearm an unused wrapper.
      if (accessor && updates.form?.previousValue) {
        for (const key of Object.keys(formEvents)) {
          registrations.get(Object.getOwnPropertyDescriptor(accessor, key)?.value)?.restore();
        }
      }
    }
  };

export const installFormListeners = () => {
  for (const type of [coreForm.FormControlDirective, coreForm.FormControlName]) {
    coreDefineProperty(type.prototype, 'ngOnChanges', observeSetup(type.prototype.ngOnChanges));
  }
  // A rename need not reconnect NgModel. Observe each actual setup, including
  // registrations deferred by NgForm, without rearming on listener disposal.
  const model = coreForm.NgModel.prototype;
  const setup = Object.getOwnPropertyDescriptor(model, '_setUpControl')!.value;
  coreDefineProperty(model, '_setUpControl', function (this: NgControl) {
    observeAccessor(this.valueAccessor, false);
    return setup.call(this);
  });
};
