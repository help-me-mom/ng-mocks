import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';

import { getGlobalState } from '../common/ng-mocks-universe';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { getBindingSource, getReadBinding, markScheduledBinding } from './func.binding';
import { clearOutputValue } from './func.output-binding';

type Params = Record<keyof any, unknown>;

type Subscription = { listeners: Set<ChangeDetectorRef>; writing: boolean };
type Setter = (value: unknown) => void;

// A stub can copy the scheduled setter to a different object.
const setters = getGlobalState(
  'render:setters',
  () => new WeakMap<Setter, { subscription: Subscription; stub?: Setter }>(),
);
// Wrapper writes can update shared parameters even when their own setter is sealed or replaced.
const observers = getGlobalState('render:observers', () => new WeakMap<object, Map<keyof any, Subscription>>());

const createSetter = (source: object, input: keyof any, subscription: Subscription, callback: Setter, stub = false) => {
  // Binding the callback eagerly can invoke user-defined name and length getters.
  const write = (value: unknown) => Function.prototype.call.call(callback, source, value);
  const set = (next: unknown) => {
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
      for (const listener of subscription.listeners) {
        listener.markForCheck();
      }
    } finally {
      subscription.writing = false;
    }
  };
  setters.set(set, { subscription, stub: stub ? callback : undefined });
  return set;
};

// Keep the getter intact and return the supplied stub when it is requested again.
export const getStubSetter = (set?: Setter) => (set && setters.get(set)?.stub) ?? set;

export const observeStubSetter = (source: object, input: keyof any, stub: Setter): void => {
  const subscription = observers.get(source)?.get(input);
  if (subscription?.listeners.size && !setters.has(stub)) {
    Object.defineProperty(source, input, { set: createSetter(source, input, subscription, stub, true) });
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
  const subscription = current?.subscription ??
    shared ??
    properties.get(input) ?? { listeners: new Set<ChangeDetectorRef>(), writing: false };
  properties.set(input, subscription);
  const descriptor = own ?? helperExtractPropertyDescriptor(source, input);
  if (
    current ||
    (!own && !Object.isExtensible(source)) ||
    own?.configurable === false ||
    (descriptor && 'value' in descriptor && descriptor.writable === false) ||
    (descriptor && !('value' in descriptor) && !descriptor.set)
  ) {
    return subscription;
  }

  // Accessors must stay lazy when the first change detection is deferred.
  let value: unknown = descriptor?.value;
  const getter = descriptor?.get;
  const write = descriptor?.set ?? ((next: unknown) => (value = next));
  const binding = {
    get: getter ? () => Function.prototype.call.call(getter, source) : () => value,
    set: createSetter(source, input, subscription, write),
  };
  markScheduledBinding(binding, descriptor);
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
    componentRef.onDestroy(() => listeners.delete(changeDetectorRef));
  }
};
