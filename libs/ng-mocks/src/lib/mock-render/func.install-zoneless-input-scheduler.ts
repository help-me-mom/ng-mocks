import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';

import { getGlobalState } from '../common/ng-mocks-universe';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { getBindingSource, getReadBinding, markScheduledBinding } from './func.binding';
import { clearOutputValue } from './func.output-binding';

type Params = Record<keyof any, unknown>;

type Subscription = { listeners: Set<ChangeDetectorRef>; writing: boolean };

// A stub can copy the scheduled setter to a different object.
const setters = getGlobalState('render:setters', () => new WeakMap<(value: unknown) => void, Subscription>());
// Wrapper writes can update shared parameters even when their own setter is sealed or replaced.
const observers = getGlobalState('render:observers', () => new WeakMap<object, Map<keyof any, Subscription>>());

const observe = (source: object, input: keyof any, shared?: Subscription): Subscription => {
  let properties = observers.get(source);
  if (!properties) {
    properties = new Map();
    observers.set(source, properties);
  }
  const own = Object.getOwnPropertyDescriptor(source, input);
  const current = own?.set && setters.get(own.set);
  const subscription = current ??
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
  const write = descriptor?.set
    ? Function.prototype.bind.call(descriptor.set, source)
    : (next: unknown) => (value = next);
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
  const binding = {
    get: descriptor?.get ? Function.prototype.bind.call(descriptor.get, source) : () => value,
    set,
  };
  markScheduledBinding(binding, descriptor);
  helperDefinePropertyDescriptor(source, input, {
    enumerable: descriptor?.enumerable ?? true,
    ...binding,
  });
  setters.set(set, subscription);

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
