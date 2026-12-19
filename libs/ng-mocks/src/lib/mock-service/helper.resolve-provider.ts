import { HTTP_INTERCEPTORS } from '@angular/common/http';

import CoreDefStack from '../common/core.def-stack';
import coreDefineProperty from '../common/core.define-property';
import { readField } from '../common/core.helpers';
import { NG_MOCKS_INTERCEPTORS } from '../common/core.tokens';
import funcGetName from '../common/func.get-name';
import { readMockOf } from '../common/func.get-source-of-mock';
import { isNgInjectionToken } from '../common/func.is-ng-injection-token';
import {
  getProviderAlias,
  getProviderTarget,
  hasProviderDeps,
  isMultiProvider,
  ModuleEntry,
  resolveModuleEntry,
} from '../common/func.resolve-module-entry';
import { getProviderRecipeKey, originalProvider } from '../common/func.resolve-provider';
import ngMocksUniverse, { getDeclarationConfig } from '../common/ng-mocks-universe';
import { generatedEntries } from '../mock/check-guts-cache';

import helperMockService from './helper.mock-service';
import { trackRemappedValue } from './helper.replace-with-mocks';
import mockProvider, { createClassMock, providerPartials } from './mock-provider';

// A keep sentinel preserves the original recipe. Only a concrete override replaces an alias.
export const getProviderOverride = (provide: unknown, recipe?: unknown) => {
  if (ngMocksUniverse.builtProviders.has(provide)) {
    const configured = ngMocksUniverse.builtProviders.get(provide);
    return configured === provide ? recipe : configured;
  }

  return undefined;
};

const createFromResolution = (
  entry: ModuleEntry,
  resolutions: CoreDefStack<any, any>,
  change: () => void,
  shared: Map<object, object>,
) => {
  const { value: provider, token: provide } = entry;
  const configured = getProviderOverride(provide);
  // MockBuilder revisits generated providers. An explicit useClass recipe can have the same fields.
  const bare = provider === provide || ('__ngMocksBare' in provider && provider.__ngMocksBare);
  const defaultMock = bare && configured === ngMocksUniverse.cacheProviders.get(provide);
  const mockDef = configured && !defaultMock ? configured : resolutions.get(provide);
  // A self useClass can reuse the selected mock. Retaining the real declaration
  // alone must never turn a separate provider recipe into a real constructor.
  if (
    !bare &&
    typeof mockDef === 'function' &&
    (mockDef === provide || hasProviderDeps(entry) || getProviderTarget(entry, 'useClass') !== provide)
  ) {
    return createMockProvider(entry, change, shared);
  }
  if (mockDef !== provide) {
    change();
  }

  if (typeof mockDef !== 'function') {
    return mockDef;
  }
  const result = { provide, useClass: mockDef };
  if (bare) {
    coreDefineProperty(result, '__ngMocksBare', true);
  }

  return result;
};

export const excludeInterceptors = (entry: ModuleEntry): boolean => {
  const { value: provider, token: provide } = entry;
  if (provide === HTTP_INTERCEPTORS && provide !== provider && ngMocksUniverse.isExcludedDef(NG_MOCKS_INTERCEPTORS)) {
    const key = getProviderRecipeKey(provider);
    if (key === 'useFactory' || key === 'useValue') {
      return true;
    }
    const existing = getProviderAlias(entry);
    const interceptor = getProviderTarget(entry, existing ? 'useExisting' : 'useClass');
    if (existing && ngMocksUniverse.config.get('ngMocksRequestedProviders')?.has(interceptor)) {
      return false;
    }
    return !ngMocksUniverse.builtProviders.get(interceptor) && !ngMocksUniverse.isProvidedDef(interceptor);
  }

  return false;
};

// if the provider is a value, we need to go through the value and to replace all mock instances.
const valueFields = ['provide', 'multi', 'useValue'];

const replaceWithMocks = (provider: any, provide: any, mockDef: any, shared: Map<object, object>) => {
  if (provide !== provider && mockDef && typeof mockDef === 'object' && 'useValue' in mockDef) {
    // The recipe can point at a different value without mutating its previous object.
    trackRemappedValue(originalProvider(mockDef), valueFields);
    const original = mockDef.useValue;
    // The router is optional. Angular registers route lists as multi values
    // and can omit the token description in production builds.
    const routes =
      Array.isArray(original) &&
      isNgInjectionToken(provide) &&
      readField(originalProvider(mockDef), 'multi') === true &&
      ['ROUTES', 'unknown'].indexOf(funcGetName(provide)) !== -1;
    const useValue = helperMockService.replaceWithMocks(original, shared, routes);
    if (!Object.is(useValue, original)) {
      // Copy only the value recipe. Other enumerable properties can be getters.
      const multi = mockDef === provider ? isMultiProvider(resolveModuleEntry(provider)) : mockDef.multi;
      const recipe = multi ? { provide, useValue, multi: true } : { provide, useValue };
      trackRemappedValue(recipe, valueFields);
      return recipe;
    }
  }

  return mockDef;
};

export const getRecipeOverride = (entry: ModuleEntry, kept?: object) => {
  const { value: provider, token: provide } = entry;
  let mockDef = getProviderOverride(provide, kept);
  // A bare class mock has no implementation of its abstract methods. Retain the module's source.
  const partial = providerPartials.get(mockDef);
  if (mockDef && provider !== provide && (partial || mockDef === ngMocksUniverse.cacheProviders.get(provide))) {
    if ('useClass' in provider || 'useExisting' in provider) {
      mockDef = createClassMock(entry, partial);
      generatedEntries.set(mockDef, entry);
    } else if (generatedEntries.has(provider)) {
      // The TestBed override pass revisits the generated factory.
      mockDef = provider;
    }
  }
  return mockDef;
};

const createMockProvider = (entry: ModuleEntry, change: () => void, shared: Map<object, object>) => {
  const { value: provider, token: provide } = entry;
  let mockDef = getRecipeOverride(entry, provider);
  const resolution = ngMocksUniverse.getResolution(provide);
  const skipMock = ngMocksUniverse.flags.has('skipMock');

  if (!mockDef && (resolution === 'keep' || (skipMock && resolution !== 'mock'))) {
    if (skipMock) {
      ngMocksUniverse.config.get('ngMocksDepsSkip')?.add(provide);
    }
    mockDef = provider;
  }
  if (!mockDef) {
    mockDef = mockProvider(provider);
  }

  mockDef = replaceWithMocks(provider, provide, mockDef, shared);
  // Kept recipes retain their identity. Comparing fields would run getters before injection.
  if (mockDef !== provider) {
    change();
  }
  // Touching only when we really provide a value.
  if (mockDef) {
    ngMocksUniverse.touches.add(provide);
  }

  return mockDef;
};

const isPreconfiguredDependency = (entry: ModuleEntry): boolean => {
  const { token: provide } = entry;
  //  we should not touch excluded providers.
  if (ngMocksUniverse.builtProviders.get(provide) === null || ngMocksUniverse.isExcludedDef(provide)) {
    return true;
  }

  return excludeInterceptors(entry);
};

const isPreconfiguredUseExisting = (entry: ModuleEntry, ngModule?: object): boolean => {
  const { token: provide } = entry;
  // A later wrapper or TestBed provider can replace a kept module alias. Resolve
  // its target only after selecting the winning recipe. Node aliases are local.
  const defer = ngMocksUniverse.getResolution(provide)
    ? !getDeclarationConfig(provide)?.__internal
    : ngModule && !entry.multi && ngMocksUniverse.flags.has('skipMock');
  if (defer) {
    // Generated aliases still connect a mock declaration to its local instance.
    return !!readMockOf(helperMockService.extractPropertyDescriptor(entry.value, 'useExisting')?.value);
  }
  const existing = getProviderAlias(entry);
  if (!existing) {
    return false;
  }
  if (readMockOf(existing)) {
    return true;
  }

  const target = getProviderTarget(entry, 'useExisting');
  ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(target);
  const resolution = ngMocksUniverse.getResolution(target);

  return resolution === 'keep' || (ngMocksUniverse.flags.has('skipMock') && resolution !== 'mock');
};

// Providers on one declaration share remapped values. Other modules can select different declarations.
export const createResolveProvider = (resolutions: CoreDefStack<any, any>, change?: () => void, ngModule?: object) => {
  const shared = resolutions.providerValues.get(ngModule) ?? new Map<object, object>();
  if (ngModule) {
    resolutions.providerValues.set(ngModule, shared);
  }
  return (input: unknown) => helperMockService.resolveProvider(input, resolutions, change, shared, ngModule);
};

export default (
  input: unknown,
  resolutions: CoreDefStack<any, any>,
  changed?: () => void,
  shared = new Map<object, object>(),
  ngModule?: object,
) => {
  const entry = resolveModuleEntry(input);
  const { value: provider, token: provide } = entry;
  const change = () => changed?.();
  if (isPreconfiguredDependency(entry)) {
    return change();
  }
  const multi = provider !== provide && isMultiProvider(entry);
  if (isPreconfiguredUseExisting(entry, ngModule)) {
    ngMocksUniverse.touches.add(provide);

    return provider;
  }
  // A bare class follows its declaration. Preserve explicit provider recipes when kept.
  const resolution = ngMocksUniverse.getResolution(provide);
  const keepRecipe =
    provider !== provide && (resolution === 'keep' || (!resolution && ngMocksUniverse.flags.has('skipMock')));
  const mockDef =
    resolutions.has(provide) && !keepRecipe
      ? createFromResolution(entry, resolutions, change, shared)
      : createMockProvider(entry, change, shared);

  return multi && mockDef !== provider && mockDef && typeof mockDef === 'object' && !mockDef.multi
    ? { ...mockDef, multi }
    : mockDef;
};
