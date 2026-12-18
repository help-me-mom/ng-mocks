import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';

import { getGlobalState } from '../common/ng-mocks-universe';
import { getConstructorPrototype } from '../mock-service/check.is-object-prototype';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import { getGeneratedAccessor } from '../mock-service/helper.mock-accessor';

import {
  copySetterBinding,
  getAccessorOwner,
  getBindingKey,
  getBindingSource,
  getPairedSetter,
  getReadBinding,
  isInheritedBinding,
  markBinding,
  markScheduledBinding,
} from './func.binding';
import { inheritedData, moveBindingValues } from './func.binding-values';
import { clearOutputValue } from './func.output-binding';

type Params = Record<keyof any, unknown>;

type Subscription = {
  listeners: Set<ChangeDetectorRef>;
  copies?: Set<Subscription>;
  source?: Subscription;
  writing: boolean;
};
type Setter = (value: unknown) => void;

// A stub can copy the scheduled setter to a different object.
const setters = getGlobalState(
  'render:setters',
  () =>
    new WeakMap<
      Setter,
      { source: object; input: keyof any; subscription: Subscription; stub?: Setter; prototype?: object }
    >(),
);
// Wrapper writes can update shared parameters even when their own setter is sealed or replaced.
const observers = getGlobalState('render:observers', () => new WeakMap<object, Map<keyof any, Subscription>>());

const isObserved = (subscription: Subscription): boolean =>
  subscription.listeners.size > 0 || !!subscription.copies?.size;

// A destroyed wrapper can still forward a binding to another live fixture.
const detach = (target: Subscription): void => {
  let current = target;
  while (current.source && current.source.copies!.delete(current)) {
    current = current.source;
    if (isObserved(current)) {
      break;
    }
  }
};

// A copied parameter can retain the scheduled getter after its setter was replaced.
const getReaderSubscription = (descriptor?: PropertyDescriptor) => {
  const set = getPairedSetter(descriptor);
  return set && setters.get(set)?.subscription;
};

const linkCopy = (target: Subscription, source?: Subscription): void => {
  // A retained setter still belongs to the same property.
  if (source === target) {
    return;
  }
  detach(target);
  target.source = source;
  // A previously detached wrapper can be used again.
  let current = target;
  while (current.source && !current.source.copies?.has(current)) {
    current.source.copies ??= new Set<Subscription>();
    current.source.copies.add(current);
    current = current.source;
  }
};

const notify = (subscription: Subscription): void => {
  // Follow each copy once. A nested write sends its own notification.
  const pending = [subscription];
  const seen = new Set(pending);
  let index = 0;
  while (index < pending.length) {
    const current = pending[index];
    index += 1;
    for (const listener of current.listeners) {
      listener.markForCheck();
    }
    for (const copy of current.copies ?? []) {
      if (!copy.writing && !seen.has(copy)) {
        seen.add(copy);
        pending.push(copy);
      }
    }
  }
};

const shadowData = (receiver: object, input: keyof any, value: unknown): void => {
  // Native writes to inherited data create a writable, enumerable property on the receiver.
  helperDefinePropertyDescriptor(receiver, input, { enumerable: true, value });
  const local = observers.get(receiver)?.get(input);
  if (local && isObserved(local)) {
    observe(receiver, input);
    if (!local.writing) {
      notify(local);
    }
  }
};

const createSetter = (
  source: object,
  input: keyof any,
  subscription: Subscription,
  callback: Setter,
  data: boolean | (() => boolean) = false,
) => {
  // Binding the callback eagerly can invoke user-defined name and length getters.
  const write = (receiver: object, value: unknown) => Function.prototype.call.call(callback, receiver, value);
  return function (this: object, next: unknown) {
    const receiver = this && isInheritedBinding(this, input, source) ? this : source;
    if (receiver !== source && (typeof data === 'function' ? data() : data)) {
      shadowData(receiver, input, next);
      return;
    }
    // A scheduled input can share its alias with an output. An explicit write can install a handler.
    clearOutputValue(receiver, input, next);
    // One assignment may pass through multiple wrappers for the same property.
    if (subscription.writing) {
      write(receiver, next);
      return;
    }
    subscription.writing = true;
    try {
      write(receiver, next);
      // setInput caches values and can skip scheduling after a direct proxy write.
      notify(subscription);
    } finally {
      subscription.writing = false;
    }
  };
};

// Keep the getter intact and return the supplied stub when it is requested again.
export const getStubSetter = (set?: Setter) => (set && setters.get(set)?.stub) ?? set;

// An instance stub retains the current counterpart from its prototype.
export const getScheduledPrototype = (key: string | symbol, def?: PropertyDescriptor) => {
  const set = getPairedSetter(def);
  const binding = set && setters.get(set);
  // A copy can have the original getter paired with the unscheduled setter.
  return binding?.input === key && (def!.set === set || def!.set === binding.stub) ? binding.prototype : undefined;
};

// A renamed setter writes to its source even if the receiver inherits the original field.
export const renameScheduledSetter = (instance: object, name: string | symbol, set: Setter): Setter => {
  const current = setters.get(set);
  if (!current || current.input === name || !isInheritedBinding(instance, current.input, current.source)) {
    return set;
  }
  const renamed: Setter = value => set(value);
  copySetterBinding(renamed, set);
  setters.set(renamed, { source: instance, input: name, subscription: current.subscription, stub: set });
  return renamed;
};

// Subscribe from the parameter back through each wrapper. An intermediate getter
// can be replaced independently, including after its original fixture was destroyed.
const observeReadBinding = (source: object, input: keyof any) => {
  const path = [...(getReadBinding(source, input).path ?? [])];
  let owner: Subscription | undefined;
  let parameter: Subscription | undefined;
  for (let index = path.length - 1; index >= 0; index -= 1) {
    owner = observe(path[index].source, path[index].key, owner);
    parameter ??= owner;
  }
  return { owner, parameter };
};

export const observeStub = (source: object, input: keyof any, descriptor: PropertyDescriptor): void => {
  const subscription = observers.get(source)?.get(input);
  if (!subscription || !isObserved(subscription)) {
    return;
  }
  // Read the property just installed. A getter-only stub retains the shared setter.
  const installed = Object.getOwnPropertyDescriptor(source, input)!;
  const stub = installed.set;
  const current = stub && setters.get(stub);
  const { owner, parameter } = observeReadBinding(source, input);
  if ('value' in descriptor) {
    // A read-only parameter can become writable after the fixture starts observing it.
    observe(source, input);
  } else if (stub && !current) {
    // A custom setter can update the parameter shared by sibling fixtures.
    const set = createSetter(source, input, parameter ?? subscription, stub);
    copySetterBinding(set, stub);
    setters.set(set, { source, input, subscription, stub });
    Object.defineProperty(source, input, { set });
  }
  const changed = 'value' in descriptor || 'get' in descriptor;
  // An own setter can also make an inherited getter independent of its prototype.
  const reader = owner ?? getReaderSubscription(installed);
  if (changed || reader) {
    linkCopy(subscription, reader ?? current?.subscription);
  }
  if (changed) {
    // Installing a copied getter can change the current value without calling a setter.
    notify(subscription);
  }
};

// Follow fields and accessors on ordinary parameters. Leave class prototypes intact.
const getObservedPrototype = (source: object, input: keyof any, descriptor?: PropertyDescriptor) => {
  if (!descriptor?.configurable && !descriptor?.writable && !descriptor?.set) {
    return undefined;
  }
  const owner = getAccessorOwner(source, getBindingKey(input));
  if (getConstructorPrototype(Object.getOwnPropertyDescriptor(owner, 'constructor')?.value) !== owner) {
    return owner as Params;
  }
  // An intermediate instance can acquire its own binding after its child renders.
  const parent = Object.getPrototypeOf(source);
  return !Object.isExtensible(parent) ||
    getConstructorPrototype(Object.getOwnPropertyDescriptor(parent, 'constructor')?.value) === parent
    ? undefined
    : parent;
};

const getSubscription = (source: object, input: keyof any): Subscription => {
  let properties = observers.get(source);
  if (!properties) {
    properties = new Map();
    observers.set(source, properties);
  }
  // Each wrapper can be rebound without disconnecting the other users of its parameters.
  const subscription = properties.get(input) ?? { listeners: new Set<ChangeDetectorRef>(), writing: false };
  properties.set(input, subscription);
  return subscription;
};

const canInstallSetter = (source: object, own?: PropertyDescriptor, descriptor?: PropertyDescriptor): boolean => {
  if (own ? !own.configurable : !Object.isExtensible(source)) {
    return false;
  }
  return !descriptor || ('value' in descriptor ? !!descriptor.writable : !!descriptor.set);
};

// A prototype stub can switch between a method and an accessor after rendering.
const installClassSetter = (
  source: object,
  input: keyof any,
  subscription: Subscription,
  descriptor: PropertyDescriptor,
) => {
  const prototype = Object.getPrototypeOf(source);
  // Copies share this binding even after the first write shadows the prototype.
  let local = false;
  let value: unknown;
  const get = function (this: object) {
    if (local) {
      return value;
    }
    const current = helperExtractPropertyDescriptor(prototype, input);
    return current?.get ? Function.prototype.call.call(current.get, this) : current?.value;
  };
  const write = function (this: object, next: unknown) {
    const current = local ? undefined : helperExtractPropertyDescriptor(prototype, input);
    if (current?.set) {
      Function.prototype.call.call(current.set, this, next);
    } else if (current && !current.writable) {
      throw new TypeError(`Cannot assign to read only property '${String(input)}'`);
    } else {
      clearOutputValue(get, input, next);
      local = true;
      value = next;
    }
  };
  const writable = () => {
    const current = local ? undefined : helperExtractPropertyDescriptor(prototype, input);
    return !current || !!current.writable;
  };
  const set = createSetter(source, input, subscription, write, writable);
  const binding = markBinding(
    { get, set },
    {
      key: getBindingKey(input),
      owner: source,
      get prototype() {
        return local ? undefined : prototype;
      },
      // Generating a method stub must never invoke an application getter or setter.
      get read() {
        return writable() ? get : undefined;
      },
    },
  );
  if (descriptor.writable) {
    moveBindingValues(source, input, get);
  }
  // Data copies share a scheduler. A class accessor must use the copy as its receiver.
  setters.set(set, {
    source,
    input,
    subscription,
    stub: descriptor.set ? write : undefined,
    get prototype() {
      return writable() ? undefined : prototype;
    },
  });
  helperDefinePropertyDescriptor(source, input, { enumerable: descriptor.enumerable, ...binding });
};

const installSetter = (
  source: object,
  input: keyof any,
  subscription: Subscription,
  descriptor?: PropertyDescriptor,
  parent?: Params,
  shared?: Subscription,
): void => {
  // Keep reading data from a sealed prototype until the first local write.
  // Accessors must stay lazy when the first change detection is deferred.
  const inherited = subscription.source;
  let value: unknown = descriptor?.value;
  const get = descriptor?.get ?? (() => (parent ? parent[input] : value));
  const write =
    descriptor?.set ??
    ((next: unknown) => {
      clearOutputValue(get, input, next);
      if (parent) {
        parent = undefined;
        inheritedData.delete(get);
        // A replacement getter can follow another source while retaining this setter.
        if (subscription.source === inherited) {
          linkCopy(subscription);
        }
      }
      value = next;
    });
  if (parent) {
    inheritedData.set(get, parent);
  }
  if (!descriptor?.set) {
    moveBindingValues(source, input, get);
  }
  const binding = {
    get,
    set: createSetter(source, input, shared ?? subscription, write, !descriptor?.set),
  };
  markScheduledBinding(binding, source, input, descriptor);
  setters.set(binding.set, { source, input, subscription, stub: descriptor?.set });
  helperDefinePropertyDescriptor(source, input, {
    enumerable: descriptor?.enumerable ?? true,
    ...binding,
  });
};

const observe = (source: object, input: keyof any, shared?: Subscription): Subscription => {
  const own = Object.getOwnPropertyDescriptor(source, input);
  const descriptor = own ?? helperExtractPropertyDescriptor(source, input);
  const current = descriptor?.set && setters.get(descriptor.set);
  const subscription = getSubscription(source, input);
  const parent = own || current ? undefined : getObservedPrototype(source, input, descriptor);
  // A sealed field cannot be wrapped, but writes through its wrapper can still notify descendants.
  const owner = !own && (current || parent) ? observe(Object.getPrototypeOf(source), input, shared) : shared;
  linkCopy(subscription, owner ?? getReaderSubscription(descriptor) ?? current?.subscription);
  // An intermediate prototype can now have a scheduler. A sealed accessor still needs a local setter.
  const inherited = parent && helperExtractPropertyDescriptor(source, input)!.configurable;
  if (!current && !inherited && canInstallSetter(source, own, descriptor)) {
    // Observe class members on the instance without changing the shared prototype.
    if (
      !own &&
      !parent &&
      descriptor &&
      !getGeneratedAccessor(descriptor.get) &&
      !getGeneratedAccessor(descriptor.set)
    ) {
      installClassSetter(source, input, subscription, descriptor);
    } else {
      installSetter(source, input, subscription, descriptor, descriptor?.set ? undefined : parent, shared);
    }
  }
  return subscription;
};

export default (fixture: ComponentFixture<Params>, inputs: Array<keyof any>): void => {
  const { changeDetectorRef, componentInstance, componentRef } = fixture;
  for (const key of inputs) {
    const input = getBindingKey(key);
    const source = getBindingSource(componentInstance, input) ?? componentInstance;
    let subscription = observe(source, input, observeReadBinding(source, input).owner);
    if (source !== componentInstance) {
      subscription = observe(componentInstance, input, subscription);
    }
    const { listeners } = subscription;
    listeners.add(changeDetectorRef);
    componentRef.onDestroy(() => {
      listeners.delete(changeDetectorRef);
      if (!isObserved(subscription)) {
        detach(subscription);
      }
    });
  }
};
