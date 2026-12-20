import { Injector, Provider } from '@angular/core';

import { ownKeys } from '../common/core.helpers';
import funcExtractForwardRef from '../common/func.extract-forward-ref';
import { isNeverMockProvider } from '../common/func.is-never-mock-provider';
import {
  getProviderTarget,
  getSelectedRecipe,
  isMultiProvider,
  ModuleEntry,
  resolveModuleEntry,
} from '../common/func.resolve-module-entry';
import { getProviderRecipeKey, readProviderTarget } from '../common/func.resolve-provider';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';

import helperDefinePropertyDescriptor from './helper.define-property-descriptor';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import { createAliasLookup, providerOrigins } from './helper.provider-sources';
import helperUseFactory from './helper.use-factory';
import { createProviderService } from './mock-service';

const applyMissingClassProperties = (instance: any, useClass: unknown) => {
  const existing = ownKeys(instance);
  const child = createProviderService(useClass);
  const keys = ownKeys(child);
  for (let index = 0; index < keys.length; index += 1) {
    const name = keys[index];
    if (existing.indexOf(name) !== -1) {
      continue;
    }
    const def = helperExtractPropertyDescriptor(child, name);
    helperDefinePropertyDescriptor(instance, name, def);
  }
};

type PartialOverride = (instance: unknown) => unknown;

// Only non-precise builder stubs extend the mock selected by an imported recipe.
export const providerPartials = getGlobalState(
  'builder:providerPartials',
  () => new WeakMap<object, PartialOverride>(),
);

// Read the implementation at injection time. An alias can precede its target
// and must get its own spies without instantiating the target.
const applyImplementations = (instance: unknown, entry: ModuleEntry, view: boolean, injector?: Injector) => {
  let current: ModuleEntry | undefined = entry;
  let lookup: ReturnType<typeof createAliasLookup> | undefined;
  const seen = new Set<object>();
  while (current && current.token !== current.value && !seen.has(current.value)) {
    seen.add(current.value);
    const source: string | undefined =
      current.mockSource ?? current.selectedRecipe ?? current.recipe ?? getProviderRecipeKey(current.value);
    if (source !== 'useClass' && source !== 'useExisting') {
      return;
    }
    const implementation: unknown =
      source in current
        ? current[source]
        : funcExtractForwardRef(readProviderTarget(current.value, source, current, false));
    if (typeof implementation === 'function') {
      applyMissingClassProperties(instance, implementation);
    }
    if (source !== 'useExisting') {
      return;
    }
    lookup ??= createAliasLookup(view, injector);
    current = lookup(implementation);
  }
};

export const createClassMock = (entry: ModuleEntry, override: PartialOverride | undefined, view: boolean) => {
  const { value: provider, token: provide } = entry;
  const key = provider === provide ? undefined : getSelectedRecipe(entry);
  if (key === 'useClass') {
    entry.mockSource = 'useClass';
  } else if (key === 'useExisting' && !('useExisting' in entry)) {
    entry.mockSource = 'useExisting';
  }
  const hasImplementation = key === 'useClass' || key === 'useExisting';
  const mock = helperUseFactory(
    provide,
    injector => {
      const instance = createProviderService(provide);
      if (hasImplementation) {
        applyImplementations(instance, entry, view, injector);
      }

      return instance;
    },
    override,
  );
  if (hasImplementation) {
    providerOrigins.set(mock.useFactory, entry);
  }
  return mock;
};

const normalizePrimitivesMap: Array<[(value: any) => boolean, any]> = [
  [value => typeof value === 'boolean', false],
  [value => typeof value === 'number', 0],
  [value => typeof value === 'string', ''],
  [value => value === null, null],
];

const normalizePrimitives = (value: any): any => {
  for (let index = 0; index < normalizePrimitivesMap.length; index += 1) {
    const [check, result] = normalizePrimitivesMap[index];
    if (check(value)) {
      return result;
    }
  }

  return undefined;
};

const createValueProvider = (provider: any, provide: any) =>
  helperUseFactory(provide, () => {
    const value = provider.useValue;
    if (value && typeof value === 'object') {
      return createProviderService(value);
    }
    return normalizePrimitives(value);
  });

export const isKeptImplementation = (useClass: unknown) => {
  // The token and its implementation can have separate provider policies.
  ngMocksUniverse.config.get('ngMocksProviderDependencies')?.add(useClass);
  const built = ngMocksUniverse.builtProviders;
  return (
    ngMocksUniverse.getResolution(useClass) === 'keep' || (built.has(useClass) && built.get(useClass) === useClass)
  );
};

const createClassProvider = (entry: ModuleEntry) => {
  const useClass = getProviderTarget(entry, 'useClass')!;
  if (ngMocksUniverse.getResolution(entry.token) !== 'mock' && isKeptImplementation(useClass)) {
    return entry.value;
  }
  const mock = helperUseFactory(entry.token, () => createProviderService(useClass));
  providerOrigins.set(mock.useFactory, entry);
  return mock;
};

const createMockProvider = (
  entry: ModuleEntry,
  cacheProviders: Map<any, any> | undefined,
  view: boolean,
): Provider | undefined => {
  const { value: provider, token: provide } = entry;
  let mockProvider: Provider | undefined;
  if (typeof provide === 'function') {
    mockProvider = createClassMock(entry, undefined, view);
  }
  if (provide === provider && mockProvider && cacheProviders) {
    cacheProviders.set(provide, mockProvider);
  }

  return mockProvider;
};

// Tokens are special subject, we can skip adding them because in a mock module they are useless.
// The main problem is that providing undefined to HTTP_INTERCEPTORS and others breaks their code.
// If a testing module / component requires omitted tokens then they should be provided manually
// during creation of TestBed module.
const handleProvider = (entry: ModuleEntry, useFactory: boolean) => {
  const { value: provider, token: provide } = entry;
  if (provide === provider) {
    return useFactory ? helperUseFactory(provider, () => undefined) : undefined;
  }
  if (isMultiProvider(entry)) {
    ngMocksUniverse.config.get('ngMocksMulti')?.add(provide);

    return undefined;
  }

  let mockProvider: any;
  const key = getSelectedRecipe(entry);
  // istanbul ignore else
  if (key === 'useValue') {
    entry.mockSource = 'useValue';
    mockProvider = createValueProvider(provider, provide);
  } else if (key === 'useExisting') {
    // An explicit mock of the alias must leave its real target alone.
    mockProvider =
      ngMocksUniverse.getResolution(provide) === 'mock' ? helperUseFactory(provide, () => undefined) : provider;
  } else if (key === 'useClass') {
    mockProvider = createClassProvider(entry);
  } else if (key === 'useFactory') {
    mockProvider = helperUseFactory(provide, () => ({}));
  }

  return mockProvider;
};

export default (provider: any, useFactory = false, view = false): Provider | undefined => {
  const entry = resolveModuleEntry(provider);
  const { token: provide } = entry;

  if (ngMocksUniverse.getResolution(provide) !== 'mock' && isNeverMockProvider(provide)) {
    return typeof provide === 'function' ? provider : undefined;
  }

  // Only pure provides should be cached to avoid their influence on
  // another different declarations.
  const cacheProviders = ngMocksUniverse.flags.has('cacheProvider')
    ? ngMocksUniverse.cacheProviders
    : /* istanbul ignore next */ undefined;
  if (provide === provider && cacheProviders && cacheProviders.has(provide)) {
    return cacheProviders.get(provide);
  }

  return createMockProvider(entry, cacheProviders, view) || handleProvider(entry, useFactory);
};
