import { ChangeDetectorRef } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';

import { getGlobalState } from '../common/ng-mocks-universe';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { clearOutputValue } from './func.output-binding';

type Params = Record<keyof any, unknown>;

// Each shared binding needs one setter. Replacing the property starts a new subscription list.
const subscribers = getGlobalState(
  'render:subscribers',
  () => new WeakMap<(value: unknown) => void, Set<ChangeDetectorRef>>(),
);

const observe = (source: Params, input: keyof any): Set<ChangeDetectorRef> | undefined => {
  const own = Object.getOwnPropertyDescriptor(source, input);
  const current = own?.set && subscribers.get(own.set);
  if (current) {
    return current;
  }

  const descriptor = own ?? helperExtractPropertyDescriptor(source, input);
  if (
    (!own && !Object.isExtensible(source)) ||
    own?.configurable === false ||
    (descriptor && 'value' in descriptor && descriptor.writable === false) ||
    (descriptor && !('value' in descriptor) && !descriptor.set)
  ) {
    return undefined;
  }

  const listeners = new Set<ChangeDetectorRef>();
  // Accessors must stay lazy when the first change detection is deferred.
  let value: unknown = descriptor?.value;
  const write = descriptor?.set ? descriptor.set.bind(source) : (next: unknown) => (value = next);
  const set = (next: unknown) => {
    // A scheduled input can share its alias with an output. An explicit write can install a handler.
    clearOutputValue(source, input, next);
    write(next);
    // setInput caches values and can skip scheduling after a direct proxy write.
    for (const listener of listeners) {
      listener.markForCheck();
    }
  };
  helperDefinePropertyDescriptor(source, input, {
    enumerable: descriptor?.enumerable ?? true,
    get: descriptor?.get ? descriptor.get.bind(source) : () => value,
    set,
  });
  subscribers.set(set, listeners);

  return listeners;
};

export default (
  fixture: ComponentFixture<Params>,
  params: Params | undefined,
  inputs: Array<keyof any>,
  implicit: boolean,
): void => {
  const { changeDetectorRef, componentRef } = fixture;
  for (const input of inputs) {
    // Implicit bindings keep the wrapper's defaults for omitted params.
    const source = params && (!implicit || input in params) ? params : fixture.componentInstance;
    const listeners = observe(source, input);
    if (listeners) {
      listeners.add(changeDetectorRef);
      componentRef.onDestroy(() => listeners.delete(changeDetectorRef));
    }
  }
};
