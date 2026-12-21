import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';

import { getGlobalState } from './ng-mocks-universe';

export const originals = getGlobalState(
  'forms:originals',
  () => new Map<object, Map<string, { descriptor?: PropertyDescriptor; installed: unknown }>>(),
);

export const replaceProperty = (target: object, key: string, replacement: PropertyDescriptor) => {
  const methods = originals.get(target) ?? new Map();
  const descriptor = Object.getOwnPropertyDescriptor(target, key);
  if (!methods.has(key) && (descriptor ? descriptor.configurable : Object.isExtensible(target))) {
    methods.set(key, { descriptor, installed: replacement.value });
    originals.set(target, methods);
    helperDefinePropertyDescriptor(target, key, { enumerable: descriptor?.enumerable, ...replacement });
  }
};

export const replaceMethod = (target: object, key: string, method: unknown) =>
  replaceProperty(target, key, { value: method });
