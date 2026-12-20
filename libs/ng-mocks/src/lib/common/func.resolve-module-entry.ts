import CoreDefStack from './core.def-stack';
import { AnyDeclaration, Type } from './core.types';
import { resolveForwardRef } from './func.extract-forward-ref';
import funcGetType from './func.get-type';
import { NgModuleWithProviders } from './func.is-ng-module-def-with-providers';
import { getProviderRecipeKey, readProviderTarget } from './func.resolve-provider';
import type { resolveModuleOverrides } from './ng-mocks-module-overrides';
import ngMocksUniverse, { getGlobalState } from './ng-mocks-universe';

// Cache comparisons and a fresh declaration must observe each forward reference only once.
export const withMockResolver = <T>(resolve: () => T): T => {
  const { config } = ngMocksUniverse;
  if (config.has('mockNgDefResolver')) {
    return resolve();
  }
  config.set('mockNgDefResolver', new CoreDefStack());
  try {
    return resolve();
  } finally {
    config.delete('mockNgDefResolver');
  }
};

// A nested import can select a generated class before its top-level module is built.
export const resolveImport = (def: unknown) =>
  ngMocksUniverse.config.get('mockNgDefResolver').get(def) ?? ngMocksUniverse.getBuildDeclaration(def);

export interface ProviderRegistration {
  provider: object;
  fallback: unknown;
  rawAlias?: unknown;
  rawClass?: unknown;
}

interface HostAliases {
  inputs?: string[];
  outputs?: string[];
}

export interface ModuleEntry {
  value: object;
  token: AnyDeclaration<unknown>;
  hostAliases?: HostAliases;
  moduleOverride?: ReturnType<typeof resolveModuleOverrides>;
  wrapper?: NgModuleWithProviders;
  // Compare the original wrapper field with the selected class without reading its getter again.
  module?: Type<unknown>;
  providers?: NgModuleWithProviders['providers'];
  recipe?: string;
  selectedRecipe?: string;
  // Generated factories read this field at injection time.
  mockSource?: 'useClass' | 'useExisting' | 'useValue';
  registration?: ProviderRegistration;
  superseded?: boolean;
  rawAlias?: unknown;
  rawClass?: unknown;
  useClass?: unknown;
  useExisting?: unknown;
  hasDeps?: boolean;
  multi?: boolean;
  rawMulti?: unknown;
}

// Only a generated host wrapper needs its own copy of the exposed names.
export const getHostAliases = (entry: ModuleEntry) => {
  const host: HostAliases = entry.value;
  entry.hostAliases ??= { inputs: host.inputs?.slice(), outputs: host.outputs?.slice() };
  return entry.hostAliases;
};

// The descriptor used for cache comparison cannot select between competing getters.
export const getSelectedRecipe = (entry: ModuleEntry) => {
  if (!('selectedRecipe' in entry)) {
    entry.selectedRecipe = getProviderRecipeKey(entry.value, undefined, entry);
  }
  return entry.selectedRecipe;
};

// Check the original alias before resolving it. A forward reference can return an empty string.
export const getProviderAlias = (entry: ModuleEntry) => {
  if (!('rawAlias' in entry)) {
    const { value } = entry;
    const hasAlias =
      value && typeof value === 'object' && 'useExisting' in value && getSelectedRecipe(entry) === 'useExisting';
    entry.rawAlias = hasAlias ? readProviderTarget(value, 'useExisting', entry) : undefined;
    // An empty alias skips target resolution. A later build can replace it with a kept token.
    if (hasAlias && !entry.rawAlias) {
      entry.useExisting = entry.rawAlias;
    }
  }
  return entry.rawAlias;
};

// A cache comparison and the new mock must select the same target, including for inherited getters.
export const getProviderTarget = (entry: ModuleEntry, key: 'useExisting' | 'useClass') => {
  if (!(key in entry)) {
    const target = key === 'useExisting' ? getProviderAlias(entry) : readProviderTarget(entry.value, key, entry);
    entry[key] = resolveForwardRef(target, ngMocksUniverse.config.get('mockNgDefResolver')?.forwardRefs);
  }
  return entry[key];
};

export const isMultiProvider = (entry: ModuleEntry): boolean => {
  if (entry.multi === undefined) {
    entry.rawMulti = 'multi' in entry.value && entry.value.multi;
    entry.multi = !!entry.rawMulti;
  }
  return entry.multi;
};

// Independent module mocks can contain the same multi provider. Keep its
// source so the receiving injector can use one key per original recipe.
export const multiSources = getGlobalState('module:multiSources', () => new WeakMap<object, ModuleEntry>());

export const getMultiMock = (entry: ModuleEntry, mock: object) => {
  const provider = { ...mock, multi: true };
  // MockBuilder can revisit a generated factory in its TestBed override pass.
  multiSources.set(provider, multiSources.get(entry.value) ?? entry);
  return provider;
};

// Angular can construct a class that uses inject() without @Injectable.
export const isServiceProvider = (provider: unknown, alias?: boolean) => {
  if (!provider || typeof provider !== 'object' || 'useValue' in provider) {
    return typeof provider === 'function';
  }
  return alias === undefined ? getProviderRecipeKey(provider, 'data') !== 'useExisting' : !alias;
};

// Even an empty dependency list selects a separate provider instead of the declared class.
export const hasProviderDeps = (entry: ModuleEntry): boolean => {
  if (entry.hasDeps === undefined) {
    entry.hasDeps = 'deps' in entry.value && !!entry.value.deps;
  }
  return entry.hasDeps;
};

// Direct imports and nested imports can share a wrapper. Leave excluded provider lists unread.
export const getModuleProviders = (entry: ModuleEntry) => {
  if (!('providers' in entry)) {
    entry.providers = entry.wrapper?.providers;
  }
  return entry.providers;
};

// Imports, re-exports and wrappers can refer to the same entry directly or through forwardRef.
export const resolveModuleEntry = (entry: unknown, register = true): ModuleEntry => {
  const resolver: CoreDefStack<unknown, unknown> | undefined = ngMocksUniverse.config.get('mockNgDefResolver');
  const references = resolver?.forwardRefs;
  const value = resolveForwardRef(entry, references);
  let registration = resolver?.moduleEntries.get(value);
  if (!registration) {
    // Read the wrapper once. Its module can also occur as a separate forwarded import.
    const module = value && typeof value === 'object' && !('provide' in value) && value.ngModule;
    registration =
      typeof module === 'function'
        ? { value, token: resolveModuleEntry(module, register).token, wrapper: value, module }
        : { value, token: funcGetType(value, references) };
    if (register) {
      resolver?.moduleEntries.set(value, registration);
    }
  }
  return registration;
};
