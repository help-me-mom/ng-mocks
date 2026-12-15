import { NgModule } from '@angular/core';

import { flatten } from '../../common/core.helpers';
import { AnyDeclaration } from '../../common/core.types';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import funcGetType from '../../common/func.get-type';
import { isNgModuleDefWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { markProviderRecipe, ProviderRecipes, touchModuleToken } from '../../mock-module/mark-providers';
import collectDeclarations from '../../resolve/collect-declarations';

import { resolveImport } from './init-module';
import { NgMeta } from './types';

// A replacement wrapper can participate in both multi-provider identity checks and root discovery.
export const resolveModuleEntry = (entry: unknown) => {
  const resolved: Map<unknown, { value: object; token: AnyDeclaration<unknown> }> =
    ngMocksUniverse.config.get('ngMocksModuleEntries');
  let registration = resolved.get(entry);
  if (!registration) {
    const value = funcExtractForwardRef(entry);
    registration = { value, token: funcGetType(value) };
    resolved.set(entry, registration);
  }
  return registration;
};

// MockBuilder resolves kept modules first, but Angular registers providers in the final import order.
export default (imports: NgMeta['imports']): ProviderRecipes => {
  const definitions: Map<unknown, NgModule> = ngMocksUniverse.config.get('ngMocksModuleDefinitions');
  const recipes: ProviderRecipes = new Map();
  const visited = new Set<unknown>();
  const register = (providers: unknown[]) => {
    for (const entry of flatten(providers)) {
      const { value, token } = resolveModuleEntry(entry);
      touchModuleToken(token);
      markProviderRecipe(value, token, recipes);
    }
  };
  const visit = (entries: unknown[]) => {
    const wrappers: unknown[] = [];
    for (const raw of flatten(entries)) {
      const { value: entry, token: selected } = resolveModuleEntry(raw);
      // Each wrapper contributes providers, even when its module has already been registered.
      if (isNgModuleDefWithProviders(entry)) {
        wrappers.push((definitions.get(entry) ?? entry).providers ?? []);
      }
      if (visited.has(selected)) {
        continue;
      }
      visited.add(selected);
      // Replacement modules and standalone imports can bypass MockModule.
      const definition = definitions.get(selected) ?? collectDeclarations(selected).NgModule;
      if (definition) {
        visit([...(definition.imports ?? []), ...(definition.exports ?? [])]);
        register(definition.providers ?? []);
      } else {
        const component = collectDeclarations(selected).Component;
        if (component?.imports) {
          // Kept standalone imports receive their TestBed overrides after provider discovery.
          const imports = flatten(component.imports)
            .map(entry => resolveModuleEntry(entry).value)
            .filter(def => !ngMocksUniverse.isExcludedDef(def))
            .map(resolveImport);
          visit(imports);
        }
      }
    }
    register(wrappers);
  };
  visit(imports);
  return recipes;
};
