import { NgModule } from '@angular/core';

import { flatten, forwardedProvider } from '../common/core.helpers';
import { isNgDef } from '../common/func.is-ng-def';
import { getModuleProviders, resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getActiveComponent, getActiveModule } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';
import collectDeclarations from '../resolve/collect-declarations';

// A kept class needs a fallback only if the imported modules do not provide it.
// A standalone component can import a module, but its own providers are local to the node.
export const collectImportedProviders = (
  imports: unknown[],
  fallback: Set<unknown>,
  references?: Map<unknown, unknown>,
) => {
  let deferred = false;
  const registered = new Set<object>();
  const pending = flatten(imports);
  const visited = new Set<unknown>();
  let index = 0;
  while (index < pending.length) {
    const entry = resolveModuleEntry(pending[index]);
    index += 1;
    const choice = ngMocksUniverse.getResolution(entry.token);
    if (visited.has(entry) || choice === 'exclude') {
      continue;
    }
    visited.add(entry);
    let providers: NgModule['providers'];
    if (entry.wrapper) {
      pending.push(entry.token);
      providers = getModuleProviders(entry);
    } else {
      const selected = choice === 'replace' ? ngMocksUniverse.getBuildDeclaration(entry.token) : entry.value;
      const meta = collectDeclarations(selected);
      // A fallback would shadow a class provider added to a kept module by TestBed.
      const module = isNgDef(selected, 'm') ? getActiveModule(selected, meta.NgModule) : undefined;
      const component = isNgDef(selected, 'c') ? getActiveComponent(selected, meta.Component) : undefined;
      flatten(module?.imports ?? component?.imports ?? [], pending);
      // Re-exported modules contribute providers even when they are absent from imports.
      flatten(module?.exports ?? [], pending);
      providers = module?.providers;
    }
    for (const provider of flatten(providers ?? [])) {
      const reference = forwardedProvider(provider);
      if (reference && references && !references.has(reference)) {
        registered.add(provider);
        deferred = true;
        continue;
      }
      const { token, value } = resolveModuleEntry(provider);
      fallback.delete(token);
      registered.add(value);
    }
  }
  // Kept recipes also reach TestBed unchanged. A shared multi provider
  // must use the same object when an unpacked module registers it again.
  for (const provider of fallback) {
    if (provider && typeof provider === 'object') {
      registered.add(provider);
    }
  }
  return { registered, deferred };
};
