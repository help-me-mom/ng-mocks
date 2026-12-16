import coreDefineProperty from '../common/core.define-property';
import funcGetName from '../common/func.get-name';

import helperMockService from './helper.mock-service';
import { registerSpyInstance } from './spy-cache';
import { MockedFunction } from './types';

export default (
  service: any,
  prefix?: string,
  methodMocks = new Map<unknown, MockedFunction>(),
  callbacks?: Map<unknown, MockedFunction>,
): Record<string | symbol, MockedFunction> => {
  const mockName = prefix || funcGetName(service);
  const value: any = {};
  registerSpyInstance(value, 'mock');

  const properties: Array<string | symbol> = [];
  const methods = helperMockService.extractMethodsFromPrototype(service, properties);
  for (const method of methods) {
    // Data fields can shadow inherited methods. Abstract sanitizer methods have no descriptor.
    const descriptor = helperMockService.extractPropertyDescriptor(service, method);
    if (descriptor && typeof descriptor.value !== 'function') {
      coreDefineProperty(value, method, undefined, descriptor.enumerable);
      continue;
    }
    // A reference outside the service can precede its owner in the object graph.
    const alias = descriptor && (methodMocks.get(descriptor.value) ?? callbacks?.get(descriptor.value));
    if (alias) {
      coreDefineProperty(value, method, alias, true);
    }
    const mock = alias ?? helperMockService.mock<MockedFunction>(value, method, undefined, mockName);
    if (descriptor) {
      methodMocks.set(descriptor.value, mock);
      callbacks?.delete(descriptor.value);
    }
  }

  for (const property of properties) {
    helperMockService.mock(value, property, 'get', mockName);
    helperMockService.mock(value, property, 'set', mockName);
  }
  // A prototype accessor with this name must not hide the mock marker.
  coreDefineProperty(value, '__ngMocks', true);
  Object.setPrototypeOf(value, service);

  return value;
};
