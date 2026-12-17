import CoreDefStack from './core.def-stack';
import { AnyDeclaration, Type } from './core.types';
import { resolveForwardRef } from './func.extract-forward-ref';
import funcGetType from './func.get-type';
import { NgModuleWithProviders } from './func.is-ng-module-def-with-providers';
import type { resolveModuleOverrides } from './ng-mocks-module-overrides';
import ngMocksUniverse from './ng-mocks-universe';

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
  rawAlias?: unknown;
  useClass?: unknown;
  useExisting?: unknown;
  hasDeps?: boolean;
  multi?: boolean;
}

// Only a generated host wrapper needs its own copy of the exposed names.
export const getHostAliases = (entry: ModuleEntry) => {
  const host: HostAliases = entry.value;
  entry.hostAliases ??= { inputs: host.inputs?.slice(), outputs: host.outputs?.slice() };
  return entry.hostAliases;
};

// Check the original alias before resolving it. A forward reference can return an empty string.
export const getProviderAlias = (entry: ModuleEntry) => {
  if (!('rawAlias' in entry)) {
    const { value } = entry;
    entry.rawAlias = value && typeof value === 'object' && 'useExisting' in value ? value.useExisting : undefined;
  }
  return entry.rawAlias;
};

// A cache comparison and the new mock must select the same target, including for inherited getters.
export const getProviderTarget = (entry: ModuleEntry, key: 'useExisting' | 'useClass') => {
  if (!(key in entry)) {
    const recipe: { useClass?: unknown } = entry.value;
    const target = key === 'useExisting' ? getProviderAlias(entry) : recipe.useClass;
    entry[key] = resolveForwardRef(target, ngMocksUniverse.config.get('mockNgDefResolver')?.forwardRefs);
  }
  return entry[key];
};

export const isMultiProvider = (entry: ModuleEntry): boolean => {
  if (entry.multi === undefined) {
    entry.multi = 'multi' in entry.value && !!entry.value.multi;
  }
  return entry.multi;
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
