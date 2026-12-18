import { DebugNode, getDebugNode, OnChanges, SimpleChanges } from '@angular/core';
import type { ControlValueAccessor, NgControl } from '@angular/forms';
import { EventManager } from '@angular/platform-browser';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import coreForm from './core.form';
import { isReference, ownKeys } from './core.helpers';
import { MockControlValueAccessorProxy } from './mock-control-value-accessor-proxy';
import { getPendingFactories, getProviderStart } from './ng-mocks-runtime-inject-declaration';
import { getGlobalState } from './ng-mocks-universe';

export const formEvents = {
  registerOnChange: ['input', 'change'],
  registerOnTouched: ['focus', 'blur'],
};

interface Listener {
  element: HTMLElement;
  name: string;
}

type Removers = Map<unknown, (owners: object[]) => void>;
type Restorers = Array<() => void>;

const listeners = getGlobalState('forms:listeners', () => new WeakMap<object, Set<Listener>>());
const rendererEvents = getGlobalState('forms:rendererEvents', () => new WeakSet<object>());
const creation = getGlobalState('forms:creation', () => new Array<Restorers>());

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
  removers?: Removers,
): T => {
  const add = EventManager.prototype.addEventListener;
  const observe: typeof add = function (this: EventManager, ...args) {
    rememberRendererEvent(getDebugNode(args[0]), args[1]);
    // A dependency resolved during initialization owns its own renderer listeners.
    // A blur listener can commit an edit without reporting a touch.
    if ((accept && !accept(args[1])) || EventManager.prototype.addEventListener !== observe) {
      return add.apply(this, args);
    }
    const entry = { element: args[0], name: args[1] };
    entries.add(entry);
    let assigned: Set<Listener>[] | undefined;
    const forget = () => {
      entries.delete(entry);
      for (const active of assigned ?? []) {
        active.delete(entry);
      }
    };
    if (args[3]?.once) {
      // The browser removes one-time listeners before invoking their callback.
      const handle = args[2];
      args[2] = function (this: unknown, ...params: unknown[]) {
        forget();
        return handle.apply(this, params);
      };
    }
    const remove = add.apply(this, args);
    let reconnect = rearm;
    const dispose = () => {
      remove();
      forget();
      // Replacing a control disposes its listener even after a one-time event.
      reconnect?.();
      reconnect = undefined;
    };
    removers?.set(dispose, owners => {
      if (!entries.delete(entry)) {
        return;
      }
      assigned = [];
      for (const owner of owners) {
        const active = getListeners(owner);
        active.add(entry);
        assigned.push(active);
      }
    });
    return dispose;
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

export const observeAccessor = (accessor: unknown, rearm = true) => {
  if (isReference(accessor) && !(accessor instanceof MockControlValueAccessorProxy) && Object.isExtensible(accessor)) {
    const entries = getListeners(accessor);
    observeRegistration(accessor, 'registerOnChange', entries, rearm);
    observeRegistration(accessor, 'registerOnTouched', entries, rearm);
  }
};

// A custom control can seal or freeze its accessor during construction. Leave
// instance fields intact and use the receiver to distinguish shared methods.
const temporary = new WeakSet<object>();
const observeMethod = (accessor: object, key: keyof typeof formEvents, restore: Restorers) => {
  let owner = Object.getPrototypeOf(accessor);
  while (owner && !Object.prototype.hasOwnProperty.call(owner, key)) {
    owner = Object.getPrototypeOf(owner);
  }
  const descriptor = owner && Object.getOwnPropertyDescriptor(owner, key);
  const register = descriptor?.value;
  if (!descriptor?.writable || typeof register !== 'function' || temporary.has(register)) {
    return;
  }
  let active = true;
  const wrapper = function (this: object, ...args: unknown[]) {
    if (!active || !isReference(this)) {
      return register.apply(this, args);
    }
    return observeListeners(
      getListeners(this),
      () => register.apply(this, args),
      name => formEvents[key].indexOf(name) !== -1,
    );
  };
  temporary.add(wrapper);
  Object.defineProperty(owner, key, { value: wrapper });
  restore.push(() => {
    active = false;
    Object.defineProperty(owner, key, { value: register });
  });
};

const observeMethods = (accessor: unknown, restore: Restorers) => {
  if (isReference(accessor) && !(accessor instanceof MockControlValueAccessorProxy)) {
    observeMethod(accessor, 'registerOnChange', restore);
    observeMethod(accessor, 'registerOnTouched', restore);
  }
};

// A custom control can inject either a directive or the NG_VALUE_ACCESSOR list.
// Track only the known dependencies. Leave unrelated services and arrays alone.
const accessors = new WeakMap<object, unknown[]>();
const observeDependency = (value: object, restore: Restorers) => {
  for (const accessor of accessors.get(value) ?? []) {
    observeMethods(accessor, restore);
  }
};

export const rememberAccessors = (value: object) => {
  accessors.set(value, Array.isArray(value) ? value : [value]);
  // Ivy can resolve the dependency while the control factory is running.
  const current = creation[creation.length - 1];
  if (current) {
    observeDependency(value, current);
  }
};

// View Engine resolves the dependencies before calling the factory.
export const withViewAccessors = <T>(args: unknown[], create: () => T) => {
  const restore: Restorers = [];
  try {
    for (const value of args) {
      if (isReference(value)) {
        observeDependency(value, restore);
      }
    }
    return create();
  } finally {
    for (const reset of restore) {
      reset();
    }
  }
};

export const observeCreation = (create: () => object, location?: Parameters<typeof getPendingFactories>) => {
  const entries = new Set<Listener>();
  const removers: Removers = new Map();
  const pending = location && getPendingFactories(...location);
  const restore: Restorers = [];
  creation.push(restore);
  try {
    if (location) {
      const [view, node] = location;
      for (let index = getProviderStart(node); index < node.directiveEnd; index += 1) {
        observeDependency(view[index], restore);
      }
    }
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
      undefined,
      removers,
    );
    if (entries.size > 0 && isReference(accessor)) {
      if (listeners.has(accessor)) {
        // Add to the existing registrations. The factory can hide its cleanup in a closure.
        assignRemaining([accessor], removers);
      } else {
        listeners.set(accessor, entries);
      }
    }
    return accessor;
  } finally {
    creation.pop();
    for (const reset of restore) {
      reset();
    }
  }
};

const assignRemaining = (owners: object[], removers: Removers) => {
  for (const assign of removers.values()) {
    assign(owners);
  }
};

const cleanupValues = (value: Map<unknown, unknown> | Set<unknown>) => {
  try {
    return value instanceof Set ? Set.prototype.values.call(value) : Map.prototype.values.call(value);
  } catch {
    // A proxy around an unrelated collection cannot receive native collection methods.
    return [];
  }
};

// Inspect one level of cleanup arrays or records without following injected services or reading getters.
const assignRemovers = (owner: object, target: object, removers: Removers) => {
  for (const key of ownKeys(target)) {
    const value = Object.getOwnPropertyDescriptor(target, key)?.value;
    if (target === owner && value !== owner && value && typeof value === 'object') {
      const prototype = Object.getPrototypeOf(value);
      if (Array.isArray(value) || !prototype || prototype === Object.prototype) {
        assignRemovers(owner, value, removers);
      } else if (value instanceof Set || value instanceof Map) {
        for (const remove of cleanupValues(value)) {
          removers.get(remove)?.([owner]);
        }
      }
    } else {
      removers.get(value)?.([owner]);
    }
  }
};

// View Engine resolves useExisting dependencies before calling one factory for the whole list.
export const observeViewFactory = (create: (...args: unknown[]) => object, args: unknown[]) => {
  const entries = new Set<Listener>();
  const removers: Removers = new Map();
  const result = observeListeners(entries, () => create(...args), undefined, undefined, removers);
  if (entries.size > 0) {
    const owners: object[] = [];
    for (const accessor of Array.isArray(result) ? result : [result]) {
      if (isReference(accessor)) {
        owners.push(accessor);
      }
    }
    if (owners.length > 1) {
      for (const accessor of owners) {
        assignRemovers(accessor, accessor, removers);
      }
    }
    // A factory can obtain an existing accessor indirectly through the injector.
    assignRemaining(owners, removers);
  }
  return result;
};

export const observeInitialization = (owner: object, init: () => void) => {
  const restore: Restorers = [];
  const accessor = Object.getOwnPropertyDescriptor(owner, 'valueAccessor')?.value;
  try {
    observeMethods(accessor, restore);
    return observeListeners(getListeners(owner), init);
  } finally {
    for (const reset of restore) {
      reset();
    }
  }
};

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
