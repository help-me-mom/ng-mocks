import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';

import { getGlobalState } from '../common/ng-mocks-universe';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { getBindingSource, getReadBinding, markScheduledBinding } from './func.binding';
import { clearOutputValue } from './func.output-binding';

type Params = Record<keyof any, unknown>;

type Subscription = {
  listeners: Set<ChangeDetectorRef>;
  copies?: Set<Subscription>;
  detach?: () => void;
  writing: boolean;
};
type Setter = (value: unknown) => void;

// A stub can copy the scheduled setter to a different object.
const setters = getGlobalState(
  'render:setters',
  () => new WeakMap<Setter, { subscription: Subscription; stub?: Setter }>(),
);
// Wrapper writes can update shared parameters even when their own setter is sealed or replaced.
const observers = getGlobalState('render:observers', () => new WeakMap<object, Map<keyof any, Subscription>>());

// Keep the target's listeners together when a copied binding is replaced or rendered again.
const linkCopy = (target: Subscription, source?: Subscription): void => {
  // A wrapper already shares the target's listeners. Its setter is not a new source.
  if (source === target) {
    return;
  }
  target.detach?.();
  target.detach = undefined;
  if (source) {
    const copies = source.copies ?? new Set<Subscription>();
    copies.add(target);
    source.copies = copies;
    target.detach = () => copies.delete(target);
  }
};

const markForCheck = (subscription: Subscription): void => {
  for (const listener of subscription.listeners) {
    listener.markForCheck();
  }
};

const notify = (subscription: Subscription): void => {
  markForCheck(subscription);
  // A copied binding can already have its own wrapper and live fixtures.
  for (const copy of subscription.copies ?? []) {
    if (!copy.writing) {
      markForCheck(copy);
    }
  }
};

const createSetter = (source: object, input: keyof any, subscription: Subscription, callback: Setter) => {
  // Binding the callback eagerly can invoke user-defined name and length getters.
  const write = (value: unknown) => Function.prototype.call.call(callback, source, value);
  return (next: unknown) => {
    // A scheduled input can share its alias with an output. An explicit write can install a handler.
    clearOutputValue(source, input, next);
    // One assignment may pass through multiple wrappers for the same property.
    if (subscription.writing) {
      write(next);
      return;
    }
    subscription.writing = true;
    try {
      write(next);
      // setInput caches values and can skip scheduling after a direct proxy write.
      notify(subscription);
    } finally {
      subscription.writing = false;
    }
  };
};

// Keep the getter intact and return the supplied stub when it is requested again.
export const getStubSetter = (set?: Setter) => (set && setters.get(set)?.stub) ?? set;

export const observeStub = (source: object, input: keyof any, descriptor: PropertyDescriptor): void => {
  const subscription = observers.get(source)?.get(input);
  if (!subscription?.listeners.size) {
    return;
  }
  // Read the property just installed. A getter-only stub retains the shared setter.
  const stub = Object.getOwnPropertyDescriptor(source, input)!.set;
  const current = stub && setters.get(stub);
  if ('value' in descriptor) {
    // A read-only parameter can become writable after the fixture starts observing it.
    observe(source, input);
  } else if (stub && !current) {
    const set = createSetter(source, input, subscription, stub);
    setters.set(set, { subscription, stub });
    Object.defineProperty(source, input, { set });
  }
  if ('value' in descriptor || 'get' in descriptor) {
    linkCopy(subscription, current?.subscription);
    // Installing a copied getter can change the current value without calling a setter.
    notify(subscription);
  }
};

const observe = (source: object, input: keyof any, shared?: Subscription): Subscription => {
  let properties = observers.get(source);
  if (!properties) {
    properties = new Map();
    observers.set(source, properties);
  }
  const own = Object.getOwnPropertyDescriptor(source, input);
  const current = own?.set && setters.get(own.set);
  const subscription = shared ?? properties.get(input) ?? { listeners: new Set<ChangeDetectorRef>(), writing: false };
  properties.set(input, subscription);
  if (current) {
    linkCopy(subscription, current.subscription);
    return subscription;
  }
  const descriptor = own ?? helperExtractPropertyDescriptor(source, input);
  if (
    (!own && !Object.isExtensible(source)) ||
    own?.configurable === false ||
    (descriptor && 'value' in descriptor && descriptor.writable === false) ||
    (descriptor && !('value' in descriptor) && !descriptor.set)
  ) {
    return subscription;
  }

  // Accessors must stay lazy when the first change detection is deferred.
  let value: unknown = descriptor?.value;
  const write = descriptor?.set ?? ((next: unknown) => (value = next));
  const binding = {
    get: descriptor?.get ?? (() => value),
    set: createSetter(source, input, subscription, write),
  };
  const stub = markScheduledBinding(binding, descriptor);
  setters.set(binding.set, { subscription, stub });
  helperDefinePropertyDescriptor(source, input, {
    enumerable: descriptor?.enumerable ?? true,
    ...binding,
  });
  return subscription;
};

export default (fixture: ComponentFixture<Params>, inputs: Array<keyof any>): void => {
  const { changeDetectorRef, componentInstance, componentRef } = fixture;
  for (const input of inputs) {
    const source = getBindingSource(componentInstance, input) ?? componentInstance;
    const { instance, key } = getReadBinding(source, input);
    const subscription = observe(instance, key);
    if (instance !== source || key !== input) {
      observe(source, input, subscription);
    }
    if (source !== componentInstance) {
      observe(componentInstance, input, subscription);
    }
    const { listeners } = subscription;
    listeners.add(changeDetectorRef);
    componentRef.onDestroy(() => {
      listeners.delete(changeDetectorRef);
      if (listeners.size === 0) {
        linkCopy(subscription);
      }
    });
  }
};
