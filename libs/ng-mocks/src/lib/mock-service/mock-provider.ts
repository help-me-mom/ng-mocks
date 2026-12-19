import { Provider } from '@angular/core';

import funcExtractForwardRef from '../common/func.extract-forward-ref';
import { isNeverMockProvider } from '../common/func.is-never-mock-provider';
import {
  getProviderTarget,
  isMultiProvider,
  ModuleEntry,
  resolveModuleEntry,
} from '../common/func.resolve-module-entry';
import ngMocksUniverse from '../common/ng-mocks-universe';

import helperDefinePropertyDescriptor from './helper.define-property-descriptor';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import helperUseFactory from './helper.use-factory';
import { createMockService } from './mock-service';

const applyMissingClassProperties = (instance: any, useClass: unknown) => {
  const existing = [...Object.getOwnPropertyNames(instance), ...Object.getOwnPropertySymbols(instance)];
  const child = createMockService(useClass);

  for (const name of [...Object.getOwnPropertyNames(child), ...Object.getOwnPropertySymbols(child)]) {
    if (existing.indexOf(name) !== -1) {
      continue;
    }
    const def = helperExtractPropertyDescriptor(child, name);
    helperDefinePropertyDescriptor(instance, name, def);
  }
};

type PartialOverride = (instance: unknown) => unknown;

// Only non-precise builder stubs extend the mock selected by an imported recipe.
export const providerPartials = new WeakMap<object, PartialOverride>();

export const createClassMock = (entry: ModuleEntry, override?: PartialOverride) => {
  const { value: provider, token: provide } = entry;
  if (provider !== provide && 'useClass' in provider) {
    entry.mockSource = 'useClass';
  } else if (provider !== provide && 'useExisting' in provider && !('useExisting' in entry)) {
    entry.mockSource = 'useExisting';
  }
  return helperUseFactory(
    provide,
    () => {
      const instance = createMockService(provide);
      // The alias keeps its own mock. Only the implementation has the abstract methods at runtime.
      const source = entry.mockSource;
      const recipe: { useClass?: unknown; useExisting?: unknown; useValue?: unknown } = provider;
      const implementation = source ? funcExtractForwardRef(recipe[source]) : entry.useExisting;
      if (typeof implementation === 'function') {
        applyMissingClassProperties(instance, implementation);
      }

      return instance;
    },
    override,
  );
};

const normalizePrimitivesMap: Array<[(value: any) => boolean, any]> = [
  [value => typeof value === 'boolean', false],
  [value => typeof value === 'number', 0],
  [value => typeof value === 'string', ''],
  [value => value === null, null],
];

const normalizePrimitives = (value: any): any => {
  for (const [check, result] of normalizePrimitivesMap) {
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
      const current = ngMocksUniverse.global.get('builder:config');
      return createMockService(value, undefined, undefined, current?.instanceValues);
    }
    return normalizePrimitives(value);
  });

const createClassProvider = (entry: ModuleEntry) => {
  const useClass = getProviderTarget(entry, 'useClass')!;
  return ngMocksUniverse.builtProviders.has(useClass) && ngMocksUniverse.builtProviders.get(useClass) === useClass
    ? entry.value
    : helperUseFactory(entry.token, () => createMockService(useClass));
};

const createMockProvider = (entry: ModuleEntry, cacheProviders?: Map<any, any>): Provider | undefined => {
  const { value: provider, token: provide } = entry;
  let mockProvider: Provider | undefined;
  if (typeof provide === 'function') {
    mockProvider = createClassMock(entry);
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
  // istanbul ignore else
  if ('useValue' in provider) {
    entry.mockSource = 'useValue';
    mockProvider = createValueProvider(provider, provide);
  } else if ('useExisting' in provider) {
    // An explicit mock of the alias must leave its real target alone.
    mockProvider =
      ngMocksUniverse.getResolution(provide) === 'mock' ? helperUseFactory(provide, () => undefined) : provider;
  } else if ('useClass' in provider) {
    mockProvider = createClassProvider(entry);
  } else if ('useFactory' in provider) {
    mockProvider = helperUseFactory(provide, () => ({}));
  }

  return mockProvider;
};

export default (provider: any, useFactory = false): Provider | undefined => {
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

  return createMockProvider(entry, cacheProviders) || handleProvider(entry, useFactory);
};
