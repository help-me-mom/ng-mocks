import coreDefineProperty from '../common/core.define-property';
import { isReference, ownKeys, readField } from '../common/core.helpers';
import { AnyType } from '../common/core.types';
import funcGetName from '../common/func.get-name';
import ngMocksUniverse from '../common/ng-mocks-universe';
import mockHelperStub from '../mock-helper/mock-helper.stub';

import checkIsClass from './check.is-class';
import checkIsInst from './check.is-inst';
import helperMockService from './helper.mock-service';
import { trackPrototype, trackValue, TrackedValues } from './helper.track-values';
import { trackFactoryMock } from './spy-cache';
import { MockedFunction } from './types';

interface MockCache {
  mocks: Map<unknown, unknown>;
  callbacks: Map<unknown, MockedFunction>;
  values?: TrackedValues;
}

type MockServiceHandler = (cache: MockCache, service: any, prefix?: string, overrides?: any) => any;

// Keep the first instance's stubs for external references. A nested service can temporarily shadow them.
const swapMethodMocks = (cache: MockCache, methods: Map<unknown, unknown>): void => {
  for (const [method, mock] of methods) {
    methods.set(method, cache.mocks.get(method) ?? mock);
    cache.mocks.set(method, mock);
  }
};

const mockVariableMap: Array<[(def: any) => boolean, MockServiceHandler]> = [
  [
    checkIsClass,
    (cache, service, prefix) => {
      const prototype = Object.getOwnPropertyDescriptor(service, 'prototype')!.value;
      trackPrototype(prototype, cache.values);
      const value = helperMockService.createMockFromPrototype(prototype, prefix);
      cache.mocks.set(service, value);

      return value;
    },
  ],
  [
    value => typeof value === 'function',
    (cache, service, prefix, callback) => {
      let value = helperMockService.mockFunction(`func:${prefix || funcGetName(service)}`);
      cache.callbacks.set(service, value);
      // A callable service can also expose methods. Leave the spy's own API intact.
      for (const key of ownKeys(service)) {
        const method = readField(service, key);
        if (typeof method === 'function' && !(key in value)) {
          // A frozen spy needs a forwarding function only when the service adds members.
          if (!Object.isExtensible(value)) {
            value = helperMockService.createClone(value);
            coreDefineProperty(value, '__ngMocks', true);
            cache.callbacks.set(service, value);
          }
          coreDefineProperty(
            value,
            key,
            callback(cache, method, `${prefix || 'instance'}.${String(key)}`),
            Object.prototype.propertyIsEnumerable.call(service, key),
          );
        }
      }

      return value;
    },
  ],
  [
    Array.isArray,
    (cache, service) => {
      const value: unknown[] = [];
      cache.mocks.set(service, value);

      return value;
    },
  ],
  [
    checkIsInst,
    (cache, service, prefix, callback) => {
      const prototype = Object.getPrototypeOf(service);
      trackPrototype(prototype, cache.values);
      const methodMocks = new Map<unknown, MockedFunction>();
      const value = helperMockService.createMockFromPrototype(prototype, prefix, methodMocks, cache.callbacks);
      cache.mocks.set(service, value);
      swapMethodMocks(cache, methodMocks);
      for (const property of ownKeys(service)) {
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
        const mock: unknown = callback(cache, descriptor.value, `${prefix || 'instance'}.${String(property)}`);
        // Omit empty fields unless they hide an inherited member. Define the
        // value directly to avoid inherited setters such as __proto__.
        if (mock !== undefined || (prototype && property in prototype)) {
          coreDefineProperty(value, property, mock, descriptor.enumerable);
        }
      }
      swapMethodMocks(cache, methodMocks);
      return value;
    },
  ],
];

const mockVariable = (cache: MockCache, service: any, prefix: string, callback: MockServiceHandler) => {
  for (const [check, createMock] of mockVariableMap) {
    if (!check(service)) {
      continue;
    }

    // The automatic array mock is always empty. The parent tracks its reference.
    if (cache.values && check !== checkIsClass && check !== Array.isArray) {
      trackValue(service, [], cache.values, true);
    }
    return cache.mocks.get(service) ?? cache.callbacks.get(service) ?? createMock(cache, service, prefix, callback);
  }
};

/**
 * Mocking all methods / properties of a class / object.
 */
const mockService: MockServiceHandler = (cache, service, prefix = '', overrides): any => {
  const value: any = mockVariable(cache, service, prefix, mockService);

  // A callable override returns a new function with the remaining mock members.
  return overrides ? mockHelperStub(value, overrides) : value;
};

// Internal providers must finish their overrides before tracking the retained spies.
export const createMockService = (service: unknown, prefix?: string, overrides?: unknown, values?: TrackedValues) =>
  mockService({ mocks: new Map(), callbacks: new Map(), values }, service, prefix, overrides);

export const createProviderService = (service: unknown) =>
  createMockService(service, undefined, undefined, ngMocksUniverse.global.get('builder:config')?.instanceValues);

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
  const overrides = isReference(args[0]) ? args[0] : undefined;

  const current = ngMocksUniverse.global.get('builder:config');
  const values = current?.spies?.resolving ? current.instanceValues : undefined;
  const instance = createMockService(service, prefix, overrides, values);
  trackFactoryMock(instance);
  return instance;
}
