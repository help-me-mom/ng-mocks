import { HTTP_INTERCEPTORS } from '@angular/common/http';

import CoreDefStack from '../common/core.def-stack';
import coreDefineProperty from '../common/core.define-property';
import { NG_MOCKS_INTERCEPTORS } from '../common/core.tokens';
import funcGetName from '../common/func.get-name';
import { readMockOf } from '../common/func.get-source-of-mock';
import { isNgInjectionToken, isStringOrInjectionToken } from '../common/func.is-ng-injection-token';
import {
  getMultiMock,
  getProviderAlias,
  getProviderTarget,
  getSelectedRecipe,
  hasProviderDeps,
  isMultiProvider,
  ModuleEntry,
  resolveModuleEntry,
} from '../common/func.resolve-module-entry';
import { originalProvider } from '../common/func.resolve-provider';
import { generatedEntries } from '../common/ng-mocks-module-registrations';
import ngMocksUniverse, { getDeclarationConfig, getDefaultResolution } from '../common/ng-mocks-universe';

import helperMockService from './helper.mock-service';
import { trackRemappedValue } from './helper.track-values';
import mockProvider, { createClassMock, isKeptImplementation, providerPartials } from './mock-provider';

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
  view: boolean,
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
    return createMockProvider(entry, change, shared, view);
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
    const key = getSelectedRecipe(entry);
    if (key === 'useFactory' || key === 'useValue') {
      return true;
    }
    const existing = getProviderAlias(entry);
    const interceptor = getProviderTarget(entry, existing ? 'useExisting' : 'useClass');
    if (existing && ngMocksUniverse.config.get('ngMocksRequestedProviders')?.has(interceptor)) {
      return false;
    }
    // Filtering a class recipe depends on its policy even if TestBed supplies the same token.
    ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(interceptor);
    return !ngMocksUniverse.builtProviders.get(interceptor) && !ngMocksUniverse.isProvidedDef(interceptor);
  }

  return false;
};

// if the provider is a value, we need to go through the value and to replace all mock instances.
const valueFields = ['provide', 'multi', 'useValue'];

export const remapProviderValue = (entry: ModuleEntry, mockDef: any, shared: Map<object, object>) => {
  const { value: provider, token: provide } = entry;
  if (
    provide !== provider &&
    mockDef &&
    typeof mockDef === 'object' &&
    'useValue' in mockDef &&
    (mockDef !== provider || getSelectedRecipe(entry) === 'useValue')
  ) {
    // The recipe can point at a different value without mutating its previous object.
    trackRemappedValue(originalProvider(mockDef), valueFields);
    const original = mockDef.useValue;
    const multi = () => (mockDef === provider ? isMultiProvider(entry) : mockDef.multi);
    // The router is optional. Angular registers route lists as multi values
    // and can omit the token description in production builds.
    const name = Array.isArray(original) && isNgInjectionToken(provide) && funcGetName(provide);
    const routes = (name === 'ROUTES' || name === 'unknown') && multi() === true ? name : undefined;
    const useValue = helperMockService.replaceWithMocks(original, shared, routes);
    if (!Object.is(useValue, original)) {
      // Copy only the value recipe. Other enumerable properties can be getters.
      const recipe = multi() ? { provide, useValue, multi: true } : { provide, useValue };
      trackRemappedValue(recipe, valueFields);
      return recipe;
    }
  }

  return mockDef;
};

export const getRecipeOverride = (entry: ModuleEntry, kept?: object, view = false) => {
  const { value: provider, token: provide } = entry;
  let mockDef = getProviderOverride(provide, kept);
  // A bare class mock has no implementation of its abstract methods. Retain the module's source.
  const partial = providerPartials.get(mockDef);
  if (mockDef && provider !== provide && (partial || mockDef === ngMocksUniverse.cacheProviders.get(provide))) {
    if ('useClass' in provider || 'useExisting' in provider) {
      mockDef = createClassMock(entry, partial, view);
      generatedEntries.set(mockDef, entry);
    } else if (generatedEntries.has(provider)) {
      // The TestBed override pass revisits the generated factory.
      mockDef = provider;
    }
  }
  return mockDef;
};

const createMockProvider = (entry: ModuleEntry, change: () => void, shared: Map<object, object>, view: boolean) => {
  const { value: provider, token: provide } = entry;
  let mockDef = getRecipeOverride(entry, provider, view);
  const resolution = ngMocksUniverse.getResolution(provide);
  const skipMock = ngMocksUniverse.flags.has('skipMock');

  if (!mockDef && (resolution === 'keep' || (skipMock && resolution !== 'mock'))) {
    if (skipMock) {
      ngMocksUniverse.config.get('ngMocksDepsSkip')?.add(provide);
    }
    mockDef = provider;
  }
  if (!mockDef) {
    mockDef = mockProvider(provider, false, view);
  }

  mockDef = remapProviderValue(entry, mockDef, shared);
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

const isClassTokenRecipe = (entry: ModuleEntry) =>
  !entry.multi &&
  entry.value !== entry.token &&
  isStringOrInjectionToken(entry.token) &&
  'useClass' in entry.value &&
  getSelectedRecipe(entry) === 'useClass';

const isPreconfiguredRecipe = (entry: ModuleEntry, ngModule?: object): boolean => {
  const { token: provide } = entry;
  // A later wrapper or TestBed provider can replace a kept module alias. Resolve
  // its target only after selecting the winning recipe. Node aliases are local.
  // Shallow discovery marks even a globally mocked alias as an internal dependency.
  const policy = ngMocksUniverse.getResolution(provide);
  const defer = policy
    ? !getDeclarationConfig(provide)?.__internal || getDefaultResolution(provide)[0] === 'mock'
    : ngModule && !entry.multi && ngMocksUniverse.flags.has('skipMock');
  if (defer) {
    // Generated aliases still connect a mock declaration to its local instance.
    return !!readMockOf(helperMockService.extractPropertyDescriptor(entry.value, 'useExisting')?.value);
  }
  // Shallow discovery creates an implicit token mock before seeing the class recipe.
  if (policy === 'mock' && isClassTokenRecipe(entry)) {
    return isKeptImplementation(getProviderTarget(entry, 'useClass'));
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
  return (input: unknown, view?: boolean, omittedMulti?: Set<unknown>) =>
    helperMockService.resolveProvider(input, resolutions, change, shared, ngModule, view, omittedMulti);
};

export default (
  input: unknown,
  resolutions: CoreDefStack<any, any>,
  changed?: () => void,
  shared = new Map<object, object>(),
  ngModule?: object,
  view = false,
  omittedMulti?: Set<unknown>,
) => {
  const entry = resolveModuleEntry(input);
  const { value: provider, token: provide } = entry;
  const change = () => changed?.();
  if (isPreconfiguredDependency(entry)) {
    return change();
  }
  const multi = provider !== provide && isMultiProvider(entry);
  if (isPreconfiguredRecipe(entry, ngModule)) {
    ngMocksUniverse.touches.add(provide);

    return provider;
  }
  // A bare class follows its declaration. Preserve explicit provider recipes when kept.
  const resolution = ngMocksUniverse.getResolution(provide);
  const keepRecipe =
    provider !== provide && (resolution === 'keep' || (!resolution && ngMocksUniverse.flags.has('skipMock')));
  const mockDef =
    resolutions.has(provide) && !keepRecipe
      ? createFromResolution(entry, resolutions, change, shared, view)
      : createMockProvider(entry, change, shared, view);

  // Only an omitted module registration can supply an empty array to a module service.
  if (multi && !mockDef) {
    omittedMulti?.add(provide);
  }
  if (multi && mockDef !== provider && mockDef && typeof mockDef === 'object' && !mockDef.multi) {
    // View providers have a different alias lookup scope.
    return view ? { ...mockDef, multi } : getMultiMock(entry, mockDef);
  }
  return mockDef;
};
