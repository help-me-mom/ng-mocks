import { Provider } from '@angular/core';

import { Type } from '../common/core.types';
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
import { MockService } from './mock-service';

const applyMissingClassProperties = (instance: any, useClass: Type<any>) => {
  const existing = [...Object.getOwnPropertyNames(instance), ...Object.getOwnPropertySymbols(instance)];
  const child = MockService(useClass);

  for (const name of [...Object.getOwnPropertyNames(child), ...Object.getOwnPropertySymbols(child)]) {
    if (existing.indexOf(name) !== -1) {
      continue;
    }
    const def = helperExtractPropertyDescriptor(child, name);
    helperDefinePropertyDescriptor(instance, name, def);
  }
};

const createFactoryProvider = (provider: any, provide: any) =>
  helperUseFactory(provide, () => {
    const instance = MockService(provide);
    // Magic below adds missed properties to the instance to
    // fulfill missed abstract methods.
    if (provide !== provider && 'useClass' in provider) {
      applyMissingClassProperties(instance, funcExtractForwardRef(provider.useClass));
    }

    return instance;
  });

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
    return value && typeof value === 'object' ? MockService(value) : normalizePrimitives(value);
  });

const createClassProvider = (entry: ModuleEntry) => {
  const useClass = getProviderTarget(entry, 'useClass')!;
  return ngMocksUniverse.builtProviders.has(useClass) && ngMocksUniverse.builtProviders.get(useClass) === useClass
    ? entry.value
    : helperUseFactory(entry.token, () => MockService(useClass));
};

const createMockProvider = (entry: ModuleEntry, cacheProviders?: Map<any, any>): Provider | undefined => {
  const { value: provider, token: provide } = entry;
  let mockProvider: Provider | undefined;
  if (typeof provide === 'function') {
    if (provider !== provide && 'useClass' in provider) {
      entry.mockSource = 'useClass';
    }
    mockProvider = createFactoryProvider(provider, provide);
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
    mockProvider = provider;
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
