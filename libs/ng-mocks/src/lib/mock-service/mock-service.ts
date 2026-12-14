import coreDefineProperty from '../common/core.define-property';
import { AnyType } from '../common/core.types';
import funcGetName from '../common/func.get-name';
import mockHelperStub from '../mock-helper/mock-helper.stub';

import checkIsClass from './check.is-class';
import checkIsInst from './check.is-inst';
import helperMockService from './helper.mock-service';

type MockServiceHandler = (cache: Map<any, any>, service: any, prefix?: string, overrides?: any) => any;

const mockVariableMap: Array<[(def: any) => boolean, MockServiceHandler]> = [
  [
    checkIsClass,
    (cache, service, prefix) => {
      const prototype = Object.getOwnPropertyDescriptor(service, 'prototype')!.value;
      const value = helperMockService.createMockFromPrototype(prototype, prefix);
      cache.set(service, value);

      return value;
    },
  ],
  [
    value => typeof value === 'function',
    (cache, service, prefix) => {
      const value = helperMockService.mockFunction(`func:${prefix || funcGetName(service)}`);
      cache.set(service, value);

      return value;
    },
  ],
  [
    Array.isArray,
    (cache, service) => {
      const value: unknown[] = [];
      cache.set(service, value);

      return value;
    },
  ],
  [
    checkIsInst,
    (cache, service, prefix, callback) => {
      const prototype = Object.getPrototypeOf(service);
      const value = helperMockService.createMockFromPrototype(prototype, prefix);
      cache.set(service, value);
      for (const property of [...Object.getOwnPropertyNames(service), ...Object.getOwnPropertySymbols(service)]) {
        const descriptor = Object.getOwnPropertyDescriptor(service, property);
        if (!descriptor || property === '__ngMocks') {
          continue;
        }
        if (!('value' in descriptor)) {
          helperMockService.mock(value, property, 'get', prefix || 'instance');
          helperMockService.mock(value, property, 'set', prefix || 'instance');
          if (!descriptor.enumerable) {
            Object.defineProperty(value, property, { enumerable: false });
          }
          continue;
        }
        const mock: any = callback(cache, descriptor.value, `${prefix || 'instance'}.${String(property)}`);
        // Omit empty fields unless they hide an inherited member. Define the
        // value directly to avoid inherited setters such as __proto__.
        if (mock !== undefined || (prototype && property in prototype)) {
          coreDefineProperty(value, property, mock, descriptor.enumerable);
        }
      }
      return value;
    },
  ],
];

const mockVariable = (cache: Map<any, any>, service: any, prefix: string, callback: MockServiceHandler) => {
  for (const [check, createMock] of mockVariableMap) {
    if (!check(service)) {
      continue;
    }

    return cache.get(service) ?? createMock(cache, service, prefix, callback);
  }
};

/**
 * Mocking all methods / properties of a class / object.
 */
const mockService: MockServiceHandler = (cache, service, prefix = '', overrides): any => {
  const value: any = mockVariable(cache, service, prefix, mockService);

  if (overrides) {
    mockHelperStub(value, overrides);
  }

  return value;
};

/**
 * MockService creates a mock instance out of an object or a class.
 * Primitives are converted to undefined.
 *
 * @see https://ng-mocks.sudo.eu/api/MockService
 */
export function MockService(service: boolean | number | string | null | undefined): undefined;

/**
 * MockService creates a mock instance out of an object or a class.
 *
 * @see https://ng-mocks.sudo.eu/api/MockService
 *
 * ```ts
 * const service = MockService(AuthService);
 * service.login(); // does nothing, it's dummy.
 */
export function MockService<T>(service: AnyType<T>, spyNamePrefix?: string): T;

/**
 * MockService creates a mock instance out of an object or a class.
 *
 * @see https://ng-mocks.sudo.eu/api/MockService
 *
 * ```ts
 * const mockUser = MockService(currentUser);
 * mockUser.save(); // does nothing, it's dummy.
 */
export function MockService<T = any>(service: object, spyNamePrefix?: string): T;

/**
 * MockService creates a mock instance out of an object or a class.
 * The second parameter can be used as overrides.
 *
 * @see https://ng-mocks.sudo.eu/api/MockService
 *
 * ```ts
 * const service = MockService(AuthService, {
 *   loggedIn: true,
 * });
 * service.login(); // does nothing, it's dummy.
 * ```
 */
export function MockService<T>(service: AnyType<T>, overrides?: Partial<T>, spyNamePrefix?: string): T;

export function MockService(service: any, ...args: any[]): any {
  const prefix = args.length > 0 && typeof args[0] === 'string' ? args[0] : args[1];
  const overrides = args.length > 0 && args[0] && typeof args[0] === 'object' ? args[0] : undefined;

  const cache = new Map();
  const result = mockService(cache, service, prefix, overrides);
  cache.clear();

  return result;
}
