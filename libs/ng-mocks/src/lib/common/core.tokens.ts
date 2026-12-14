import { InjectionToken } from '@angular/core';
import { MetadataOverride } from '@angular/core/testing';

import { AnyType } from './core.types';
import { getGlobalState } from './ng-mocks-universe';

// MockBuilder and the TestBed hook can come from different package entries.
const createToken = <T = void>(name: string): InjectionToken<T> =>
  getGlobalState(`token:${name}`, () => {
    const token: InjectionToken<T> & { __ngMocksSkip?: boolean } = new InjectionToken<T>(name);
    token.__ngMocksSkip = true;
    return token;
  });

/**
 * NG_MOCKS token is a map from a declaration to its mock copy.
 *
 * @internal
 *
 * ```ts
 * const MockClass = TestBed.inject(NG_MOCKS).get(RealClass);
 * ```
 */
export const NG_MOCKS = createToken<Map<any, any>>('NG_MOCKS');

/**
 * NG_MOCKS_TOUCHES token is a set of all touched declarations during mock process.
 *
 * @internal
 *
 * ```ts
 * const touched = TestBed.inject(NG_MOCKS_TOUCHES).has(RealClass);
 * ```
 */
export const NG_MOCKS_TOUCHES = createToken<Set<any>>('NG_MOCKS_TOUCHES');

/**
 * NG_MOCKS_OVERRIDES token contains overrides for:
 * - TestBed.overrideModule
 * - TestBed.overrideComponent
 * - TestBed.overrideDirective
 * - TestBed.overrideProvider
 *
 * It is used when there is no way to provide a mock copy and an override is required.
 * For example, if we want to keep a component, but to override one of its local providers.
 *
 * @internal
 */
export const NG_MOCKS_OVERRIDES = createToken<Map<AnyType<any>, MetadataOverride<any>>>('NG_MOCKS_OVERRIDES');

/**
 * NG_MOCKS_GUARDS token influences on provided guards in MockBuilder.
 * More info by the links below.
 *
 * @see https://ng-mocks.sudo.eu/api/MockBuilder#ng_mocks_guards-token
 * @see https://ng-mocks.sudo.eu/guides/routing-guard
 */
export const NG_MOCKS_GUARDS = createToken('NG_MOCKS_GUARDS');

/**
 * NG_MOCKS_RESOLVERS token influences on provided resolvers in MockBuilder.
 * More info by the links below.
 *
 * @see https://ng-mocks.sudo.eu/api/MockBuilder#ng_mocks_resolvers-token
 * @see https://ng-mocks.sudo.eu/guides/routing-resolver
 */
export const NG_MOCKS_RESOLVERS = createToken('NG_MOCKS_RESOLVERS');

/**
 * NG_MOCKS_INTERCEPTORS token influences on provided interceptors in MockBuilder.
 * More info by the links below.
 *
 * @see https://ng-mocks.sudo.eu/api/MockBuilder#ng_mocks_interceptors-token
 * @see https://ng-mocks.sudo.eu/guides/http-interceptor
 */
export const NG_MOCKS_INTERCEPTORS = createToken('NG_MOCKS_INTERCEPTORS');

/**
 * NG_MOCKS_ROOT_PROVIDERS token influences on root providers in MockBuilder,
 * which aren't provided in specified modules.
 * It helps to mock or keep them automatically.
 *
 * @see https://ng-mocks.sudo.eu/api/MockBuilder#ng_mocks_root_providers-token
 */
export const NG_MOCKS_ROOT_PROVIDERS = createToken('NG_MOCKS_ROOT_PROVIDERS');
