import { NgModule } from '@angular/core';

import { flatten } from '../../common/core.helpers';
import { AnyDeclaration } from '../../common/core.types';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import funcGetType from '../../common/func.get-type';
import { isNgModuleDefWithProviders, NgModuleWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import {
  markProviderRecipe,
  markServiceProvider,
  ProviderRecipes,
  touchModuleToken,
} from '../../mock-module/mark-providers';
import { trackDependencyList, trackValue } from '../../mock-service/helper.replace-with-mocks';
import collectDeclarations from '../../resolve/collect-declarations';

import { resolveImport } from './init-module';
import { NgMeta } from './types';

// Reuse the forward references already resolved during dependency discovery.
export const resolveModuleEntry = (entry: unknown) => {
  const resolved: Map<unknown, { value: object; token: AnyDeclaration<unknown> }> =
    ngMocksUniverse.config.get('ngMocksModuleEntries');
  let registration = resolved.get(entry);
  if (!registration) {
    const value = funcExtractForwardRef(entry);
    registration = resolved.get(value) ?? { value, token: funcGetType(value) };
    resolved.set(entry, registration);
  }
  return registration;
};

// MockBuilder resolves kept modules first, but Angular registers providers in the final import order.
export default (imports: NgMeta['imports'], requested: ReadonlyMap<unknown, unknown>) => {
  const definitions: Map<unknown, NgModule> = ngMocksUniverse.config.get('ngMocksModuleDefinitions');
  const moduleProviders = new Set<object>();
  const recipes: ProviderRecipes = new Map();
  const visited = new Set<unknown>();
  // A module can register a standalone host that TestBed will override. Discover the
  // tokens before visiting imports, then apply their recipes in Angular's import order.
  const prepare = (owner: unknown, providers?: unknown[]) =>
    flatten(providers ?? []).map(entry => {
      const registration = resolveModuleEntry(entry);
      touchModuleToken(registration.token);
      if (!definitions.has(owner)) {
        markServiceProvider(registration.value, registration.token);
      }
      return registration;
    });
  const register = (providers: ReturnType<typeof prepare>) => {
    for (const { value, token } of providers) {
      markProviderRecipe(value, token, recipes);
      if (value && typeof value === 'object' && 'multi' in value) {
        moduleProviders.add(value);
      }
    }
  };
  const prepareWrapper = (wrapper: NgModuleWithProviders) => {
    const resolved = definitions.get(wrapper);
    const providers = (resolved ?? wrapper).providers;
    const entries = prepare(wrapper, providers);
    if (!resolved) {
      // Repeated imports register the list again without calling its getter twice.
      definitions.set(wrapper, { providers });
      trackValue(wrapper, ['providers']);
      if (providers) {
        trackDependencyList(providers);
      }
    }
    return entries;
  };
  const visit = (entries: unknown[]) => {
    const wrappers: Array<ReturnType<typeof prepare>> = [];
    for (const raw of flatten(entries)) {
      const { value: entry, token: selected } = resolveModuleEntry(raw);
      // Each wrapper contributes providers, even when its module has already been registered.
      if (isNgModuleDefWithProviders(entry)) {
        wrappers.push(prepareWrapper(entry));
      }
      if (visited.has(selected)) {
        continue;
      }
      visited.add(selected);
      // Replacement modules and standalone imports can bypass MockModule.
      const definition = definitions.get(selected) ?? collectDeclarations(selected).NgModule;
      if (definition) {
        if (!definitions.has(selected)) {
          markServiceProvider(selected, selected);
        }
        const providers = prepare(selected, definition.providers);
        visit([...(definition.imports ?? []), ...(definition.exports ?? [])]);
        register(providers);
      } else {
        const component = collectDeclarations(selected).Component;
        if (component?.imports) {
          // TestBed targets the selected declaration. A separate mock leaves the original imports intact.
          const touched = ngMocksUniverse.touches.has(selected) || requested.has(selected);
          const target = ngMocksUniverse.getBuildDeclaration(selected) || selected;
          if (!touched || target !== selected) {
            visit(component.imports);
            continue;
          }
          const imports = flatten(component.imports)
            .map(entry => resolveModuleEntry(entry).value)
            .filter(def => !ngMocksUniverse.isExcludedDef(def))
            .map(resolveImport);
          visit(imports);
        }
      }
    }
    for (const providers of wrappers) {
      register(providers);
    }
  };
  // TestBed wrappers are requested registrations. Match them against the imported ones first.
  visit(imports.map(entry => (isNgModuleDefWithProviders(entry) ? entry.ngModule : entry)));
  return { moduleProviders, recipes };
};
