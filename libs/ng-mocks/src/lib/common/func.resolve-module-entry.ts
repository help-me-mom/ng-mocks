import CoreDefStack from './core.def-stack';
import { AnyDeclaration, Type } from './core.types';
import { resolveForwardRef } from './func.extract-forward-ref';
import funcGetType from './func.get-type';
import { NgModuleWithProviders } from './func.is-ng-module-def-with-providers';
import ngMocksUniverse from './ng-mocks-universe';

export interface ModuleEntry {
  value: object;
  token: AnyDeclaration<unknown>;
  wrapper?: NgModuleWithProviders;
  // Compare the original wrapper field with the selected class without reading its getter again.
  module?: Type<unknown>;
  providers?: NgModuleWithProviders['providers'];
}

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
