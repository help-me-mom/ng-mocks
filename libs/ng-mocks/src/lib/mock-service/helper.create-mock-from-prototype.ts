import coreDefineProperty from '../common/core.define-property';
import funcGetName from '../common/func.get-name';

import helperMockService from './helper.mock-service';
import { MockedFunction } from './types';

export default (service: any, prefix?: string): Record<string | symbol, MockedFunction> => {
  const mockName = prefix || funcGetName(service);
  const value: any = {};
  coreDefineProperty(value, '__ngMocks', true);

  const properties: Array<string | symbol> = [];
  const methods = helperMockService.extractMethodsFromPrototype(service, properties);
  for (const method of methods) {
    helperMockService.mock(value, method, undefined, mockName);
  }

  for (const property of properties) {
    helperMockService.mock(value, property, 'get', mockName);
    helperMockService.mock(value, property, 'set', mockName);
  }
  Object.setPrototypeOf(value, service);

  return value;
};
