import { OnChanges, SimpleChanges } from '@angular/core';
import type { NgControl, NgModel } from '@angular/forms';

import { getAccessorOwner } from '../mock-render/func.binding';
import helperCreateClone from '../mock-service/helper.create-clone';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import coreDefineProperty from './core.define-property';
import coreForm from './core.form';
import { isReference, readField } from './core.helpers';
import { MockControlValueAccessorProxy } from './mock-control-value-accessor-proxy';
import {
  formEvents,
  getListeners,
  Listener,
  listeners,
  observeAsyncSetup,
  observeDestroyRefs,
  observeListeners,
  Removers,
  setupListeners,
  writes,
} from './ng-mocks-form-events';
import { listenerFields } from './ng-mocks-form-fields';
import { originals, replaceMethod, replaceProperty } from './ng-mocks-form-overrides';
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

export const resetFormWrites = () => {
  release(writes);
  resetAccessorEffects();
};

export const isLockedRegistration = (accessor: object, key: keyof typeof formEvents) => {
  const field = Object.getOwnPropertyDescriptor(accessor, key);
  return typeof field?.value === 'function' && !field.configurable && !field.writable;
};

const hasLockedRegistration = (accessor: unknown): accessor is object =>
  isReference(accessor) &&
  (isLockedRegistration(accessor, 'registerOnChange') || isLockedRegistration(accessor, 'registerOnTouched'));

type AccessorMethod = keyof typeof formEvents | 'writeValue' | 'setDisabledState' | 'registerOnValidatorChange';

// Keep the registration's event filter when setup schedules a listener for a later render.
type AccessorEffect = <T>(run: () => T, events?: string[]) => T;
export const accessorEffects = getGlobalState('forms:accessorEffects', () => ({
  active: new WeakMap<object, AccessorEffect>(),
  elements: new WeakMap<object, HTMLElement>(),
  hosts: new WeakMap<object, <T>(run: () => T, callback: unknown) => T>(),
}));
// A useValue accessor can outlive the view and injector that first configured it.
export const resetAccessorEffects = () => {
  accessorEffects.active = new WeakMap();
  accessorEffects.elements = new WeakMap();
  accessorEffects.hosts = new WeakMap();
};
export const observeSetupListeners = <T>(owner: object, run: () => T, events?: string[], scheduled = false) => {
  const effects = accessorEffects.active.get(owner);
  const result = observeListeners(getListeners(owner), effects ? () => effects(run, events) : run, events);
  // A render scheduler can discard the return value of an async callback.
  if ((scheduled && events) || (result && typeof result === 'object' && 'then' in result)) {
    observeAsyncSetup(owner, assignRemovers, accessorEffects.elements.get(owner), { events });
  }
  return result;
};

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
    const apply = () => register.apply(this, args);
    const host = events && accessorEffects.hosts.get(this);
    const run = host ? () => host(apply, args[0]) : apply;
    const result =
      key === 'registerOnValidatorChange' ? observeListeners(new Set(), run) : observeSetupListeners(this, run, events);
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

type OutputHandler = (...values: unknown[]) => unknown;
const outputMethods = ['next', 'error', 'complete'] as const;
const isOutputHandler = (value: unknown): value is OutputHandler => typeof value === 'function';

// A parent's output handler can register a preview on the same input.
// Keep those listeners outside the accessor's setup and cleanup groups.
const outputHandler = (handle: OutputHandler, forwarded?: object, observer?: object) =>
  function (this: unknown, ...values: unknown[]) {
    // Older RxJS uses a context with its own unsubscribe method.
    const context = this === forwarded ? observer : this;
    return observeListeners(
      new Set(),
      () => handle.apply(context, values),
      () => false,
    );
  };

// Keep the subscriber identity and teardown list. EventEmitter binds these
// methods during subscribe, and an operator can deliver a value on completion.
const observeSubscriber = (subscriber: object) => {
  for (const key of outputMethods) {
    const method = helperExtractPropertyDescriptor(subscriber, key)?.value;
    if (isOutputHandler(method)) {
      replaceMethod(subscriber, key, helperCreateClone(method, undefined, undefined, outputHandler(method)));
    }
  }
};

// Some Subscribables return only an unsubscribe handle. Forward the observer's
// callbacks with the original receiver, including handlers replaced after setup.
const outputObserver = (observer: object) => {
  // A Subject is also an observer and has unsubscribe, but no teardown list.
  if ('add' in observer && 'unsubscribe' in observer) {
    observeSubscriber(observer);
    return observer;
  }
  const forwarded = Object.create(observer);
  for (const key of outputMethods) {
    if (key in observer) {
      Object.defineProperty(forwarded, key, {
        get: () => {
          const method = (observer as Partial<Record<typeof key, unknown>>)[key];
          return isOutputHandler(method) ? outputHandler(method, forwarded, observer) : method;
        },
      });
    }
  }
  return forwarded;
};

const observeOutput = (output: unknown) => {
  const subscribe = helperExtractPropertyDescriptor(output, 'subscribe')?.value;
  if (isReference(output) && typeof subscribe === 'function' && !originals.get(output)?.has('subscribe')) {
    replaceMethod(
      output,
      'subscribe',
      helperCreateClone(subscribe, undefined, undefined, function (this: object, ...args: unknown[]) {
        const handle = args[0];
        if (handle && typeof handle === 'object') {
          args[0] = outputObserver(handle);
        } else {
          // Positional subscribe can omit next and supply only error or complete.
          for (let index = 0; index < args.length && index < outputMethods.length; index += 1) {
            const callback = args[index];
            if (isOutputHandler(callback)) {
              args[index] = outputHandler(callback);
            }
          }
        }
        return subscribe.apply(this, args);
      }),
    );
  }
};

export const observeFormOutput = (instance: object, key: string) => {
  const descriptor = helperExtractPropertyDescriptor(instance, key);
  const get = descriptor?.get;
  if (get) {
    // Let Angular decide whether to read the output at all.
    replaceProperty(instance, key, {
      ...descriptor,
      get() {
        const output = get.call(this);
        observeOutput(output);
        return output;
      },
    });
  } else {
    observeOutput(descriptor?.value);
  }
};

const observeWrites = (target: object) => {
  observeMethod(target, 'writeValue', writes);
  observeMethod(target, 'setDisabledState', writes);
};

const isAccessor = (value: unknown): value is object =>
  isReference(value) && !(value instanceof MockControlValueAccessorProxy);

const observeControlWrites = (control: unknown) => {
  const accessor = isReference(control) && Object.getOwnPropertyDescriptor(control, 'valueAccessor')?.value;
  if (isAccessor(accessor)) {
    observeWrites(accessor);
  }
};

const observeMethods = (accessor: unknown, restore: Restorers, includeFields = false) => {
  if (isAccessor(accessor)) {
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
    // Even a synchronous registration can replace its handlers later.
    // Only the selected accessor can claim its callbacks and cleanup handles.
    if (isAccessor(accessor)) {
      const host = accessorEffects.elements.get(control) ?? accessorEffects.elements.get(accessor);
      observeAsyncSetup(accessor, assignRemovers, host);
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
  const pending = location ? getPendingFactories(...location) : [];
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
    const owns = () => {
      for (const entry of pending) {
        if (entry.resolving) {
          return false;
        }
      }
      return true;
    };
    const run = location ? () => observeDestroyRefs(create, location, owns) : create;
    const accessor = observeListeners(entries, run, location && owns, removers);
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

const assignRemovers = (owner: object, removers: Pick<Removers, 'get'>) => {
  for (const field of listenerFields(owner)) {
    removers.get(field)?.([owner]);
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
        assignRemovers(accessor, removers);
      }
    }
    // A factory can obtain an existing accessor indirectly through the injector.
    assignRemaining(owners, removers);
  }
  return result;
};

export const observeInitialization = <T>(owner: object, init: () => T) => {
  const restore: Restorers = new Set();
  const accessor = Object.getOwnPropertyDescriptor(owner, 'valueAccessor')?.value;
  try {
    observeMethods(accessor, restore);
    return observeSetupListeners(owner, init);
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
