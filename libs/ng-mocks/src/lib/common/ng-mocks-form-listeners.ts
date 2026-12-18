import { OnChanges, SimpleChanges } from '@angular/core';
import type { NgControl, NgModel } from '@angular/forms';

import { getAccessorOwner } from '../mock-render/func.binding';
import helperCreateClone from '../mock-service/helper.create-clone';

import coreDefineProperty from './core.define-property';
import coreForm from './core.form';
import { isReference, ownKeys, readField } from './core.helpers';
import { MockControlValueAccessorProxy } from './mock-control-value-accessor-proxy';
import {
  formEvents,
  getListeners,
  Listener,
  listeners,
  observeListeners,
  Removers,
  setupListeners,
  writes,
} from './ng-mocks-form-events';
import { getPendingFactories, getProviderStart } from './ng-mocks-runtime-inject-declaration';
import { getGlobalState } from './ng-mocks-universe';

export { formEvents, hasRendererListener, isRendererEvent, rememberRendererEvent } from './ng-mocks-form-events';

type Restorers = Set<() => void>;
const creation = getGlobalState('forms:creation', () => new Array<Restorers>());

const release = (restore: Restorers) => {
  for (const reset of restore) {
    reset();
  }
  restore.clear();
};

export const resetFormWrites = () => release(writes);

export const isLockedRegistration = (accessor: object, key: keyof typeof formEvents) => {
  const field = Object.getOwnPropertyDescriptor(accessor, key);
  return typeof field?.value === 'function' && !field.configurable && !field.writable;
};

const hasLockedRegistration = (accessor: unknown): accessor is object =>
  isReference(accessor) &&
  (isLockedRegistration(accessor, 'registerOnChange') || isLockedRegistration(accessor, 'registerOnTouched'));

type AccessorMethod = keyof typeof formEvents | 'writeValue' | 'setDisabledState' | 'registerOnValidatorChange';

// Several controls can use the same prototype while NgForm queues their setup.
const temporary = new WeakMap<object, (restore: Restorers) => void>();
const abandoned = getGlobalState('forms:abandoned', () => new WeakMap<object, () => void>());
const observeMethod = (target: object, key: AccessorMethod, restore: Restorers) => {
  let owner = getAccessorOwner(target, key);
  const descriptor = owner && Object.getOwnPropertyDescriptor(owner, key);
  if (!descriptor || typeof descriptor.value !== 'function') {
    return;
  }
  // An extensible accessor can shadow a locked method on its prototype.
  const shadow = !descriptor.writable && !descriptor.configurable;
  if (shadow) {
    if (owner === target || !Object.isExtensible(target)) {
      return;
    }
    owner = target;
  }
  const register = descriptor.value;
  const queued = temporary.get(register);
  if (queued) {
    queued(restore);
    return;
  }
  // An accessor can also listen during the initial write, before it receives any callbacks.
  const events = key === 'registerOnChange' || key === 'registerOnTouched' ? formEvents[key] : undefined;
  // A sibling can replace its method after the first setup has already finished.
  const pending = new Set<Restorers>();
  const observe = function (this: object, ...args: unknown[]) {
    if (pending.size === 0 || !isReference(this) || abandoned.has(this)) {
      return register.apply(this, args);
    }
    const result = observeListeners(
      key === 'registerOnValidatorChange' ? new Set() : getListeners(this),
      () => register.apply(this, args),
      events,
    );
    // Angular can clean up and reconnect a control in the same update.
    // Follow the method left by cleanup until the new callbacks are registered.
    if (events && (getAccessorOwner(this, key) !== owner || readField(owner, key) !== wrapper)) {
      for (const active of pending) {
        observeMethod(this, key, active);
      }
    }
    return result;
  };
  // Keep the spy API available while Angular can still write through the accessor.
  const wrapper = events ? observe : helperCreateClone(register, undefined, undefined, observe);
  const retain = (active: Restorers) => {
    if (pending.has(active)) {
      return;
    }
    pending.add(active);
    active.add(() => {
      pending.delete(active);
      const current = Object.getOwnPropertyDescriptor(owner, key);
      if (pending.size === 0 && current && current.value === wrapper) {
        if (shadow && current.configurable) {
          delete (owner as Record<string, unknown>)[key];
        } else if (current.writable || current.configurable) {
          Object.defineProperty(owner, key, { value: register });
        }
      }
    });
  };
  temporary.set(wrapper, retain);
  if (shadow) {
    coreDefineProperty(owner, key, wrapper);
  } else {
    Object.defineProperty(owner, key, { value: wrapper });
  }
  retain(restore);
};

const observeWrites = (target: object) => {
  observeMethod(target, 'writeValue', writes);
  observeMethod(target, 'setDisabledState', writes);
};

const observeControlWrites = (control: unknown) => {
  const accessor = isReference(control) && Object.getOwnPropertyDescriptor(control, 'valueAccessor')?.value;
  if (isReference(accessor) && !(accessor instanceof MockControlValueAccessorProxy)) {
    observeWrites(accessor);
  }
};

const observeMethods = (accessor: unknown, restore: Restorers, includeFields = false) => {
  if (isReference(accessor) && !(accessor instanceof MockControlValueAccessorProxy)) {
    // A custom control may freeze its dependencies during construction. Leave their fields intact.
    const target = includeFields ? accessor : Object.getPrototypeOf(accessor);
    observeMethod(target, 'registerOnChange', restore);
    observeMethod(target, 'registerOnTouched', restore);
    observeWrites(target);
  }
};

// A validator can listen during the same synchronous setup as a locked accessor.
const observeValidators = (control: object, restore: Restorers) => {
  for (const key of ['_rawValidators', '_rawAsyncValidators']) {
    const validators = readField(control, key);
    if (Array.isArray(validators)) {
      for (const validator of validators) {
        observeMethod(validator, 'registerOnValidatorChange', restore);
      }
    }
  }
};

export const observeAccessor = (accessor: unknown, setup: () => void, deferred = false, control: object = {}) => {
  const restore: Restorers = new Set();
  try {
    observeMethods(accessor, restore, true);
    // Frozen registration fields cannot be wrapped. Observe the surrounding setup instead.
    if (!deferred && hasLockedRegistration(accessor)) {
      observeValidators(control, restore);
      observeListeners(getListeners(accessor, setupListeners), setup);
    } else {
      setup();
    }
  } finally {
    if (deferred && isReference(accessor)) {
      // TestBed can reset before the microtask in which NgForm adds the control.
      const cancel = () => {
        // A new form can wrap the same prototype before the old microtask runs.
        abandoned.set(accessor, cancel);
        release(restore);
      };
      writes.add(cancel);
      void Promise.resolve().then(() => {
        writes.delete(cancel);
        // A rename can queue more than one setup on this accessor.
        if (abandoned.get(accessor) === cancel) {
          abandoned.delete(accessor);
        }
        release(restore);
      });
    } else {
      release(restore);
    }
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
  const restore: Restorers = new Set();
  try {
    for (const value of args) {
      if (isReference(value)) {
        observeDependency(value, restore);
      }
    }
    return create();
  } finally {
    release(restore);
  }
};

export const observeCreation = (create: () => object, location?: Parameters<typeof getPendingFactories>) => {
  const entries = new Set<Listener>();
  const removers: Removers = new Map();
  const pending = location && getPendingFactories(...location);
  const restore: Restorers = new Set();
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
    // A custom control can replace its initial listener on the next model write.
    observeControlWrites(accessor);
    return accessor;
  } finally {
    creation.pop();
    release(restore);
  }
};

const assignRemaining = (owners: object[], removers: Removers, registry = listeners) => {
  for (const assign of removers.values()) {
    assign(owners, registry);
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
  const result = observeListeners(entries, () => create(...args), undefined, removers);
  observeControlWrites(result);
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
  const restore: Restorers = new Set();
  const accessor = Object.getOwnPropertyDescriptor(owner, 'valueAccessor')?.value;
  try {
    observeMethods(accessor, restore);
    return observeListeners(getListeners(owner), init);
  } finally {
    release(restore);
  }
};

const observeSetup = (changes: OnChanges['ngOnChanges']) =>
  function (this: NgControl, updates: SimpleChanges): void {
    observeAccessor(this.valueAccessor, () => changes.call(this, updates), false, this);
  };

// A group can reconnect a named control without an input change or a listener disposer.
// FormGroupDirective and FormArrayDirective can inherit this method from a common base.
const observeGroupUpdates = () => {
  const key = '_updateDomValue';
  const owner = getAccessorOwner(coreForm.FormGroupDirective.prototype, key);
  const update = Object.getOwnPropertyDescriptor(owner, key)!.value;
  coreDefineProperty(owner, key, function (this: { directives: NgControl[] }) {
    const restore: Restorers = new Set();
    const locked: object[] = [];
    try {
      for (const directive of this.directives) {
        const accessor = directive.valueAccessor;
        observeMethods(accessor, restore, true);
        if (hasLockedRegistration(accessor)) {
          observeValidators(directive, restore);
          locked.push(accessor);
        }
      }
      if (locked.length === 0) {
        return update.call(this);
      }
      // The update can dispose the initial listener and register its replacement.
      const removers: Removers = new Map();
      const result = observeListeners(new Set(), () => update.call(this), undefined, removers);
      assignRemaining(locked, removers, setupListeners);
      return result;
    } finally {
      release(restore);
    }
  });
};

export const installFormListeners = () => {
  observeGroupUpdates();
  for (const type of [coreForm.FormControlDirective, coreForm.FormControlName]) {
    coreDefineProperty(type.prototype, 'ngOnChanges', observeSetup(type.prototype.ngOnChanges));
  }
  // A rename need not reconnect NgModel. Observe each actual setup.
  const model = coreForm.NgModel.prototype;
  const setup = Object.getOwnPropertyDescriptor(model, '_setUpControl')!.value;
  coreDefineProperty(model, '_setUpControl', function (this: NgModel) {
    observeAccessor(
      this.valueAccessor,
      () => setup.call(this),
      !!this.formDirective && !this.options?.standalone,
      this,
    );
  });
};
