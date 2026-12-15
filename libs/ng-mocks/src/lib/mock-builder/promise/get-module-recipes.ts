import { NgModule } from '@angular/core';

import { flatten } from '../../common/core.helpers';
import funcExtractForwardRef from '../../common/func.extract-forward-ref';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import funcGetType from '../../common/func.get-type';
import { isNgModuleDefWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { markProviderRecipe, ProviderRecipes } from '../../mock-module/mark-providers';
import collectDeclarations from '../../resolve/collect-declarations';

import { NgMeta } from './types';

// MockBuilder resolves kept modules first, but Angular registers providers in the final import order.
export default (imports: NgMeta['imports']): ProviderRecipes => {
  const definitions: Map<unknown, NgModule> = ngMocksUniverse.config.get('ngMocksModuleDefinitions');
  const resolved: Map<unknown, { provider: unknown; token: unknown }> =
    ngMocksUniverse.config.get('ngMocksResolvedProviders');
  const recipes: ProviderRecipes = new Map();
  const visited = new Set<unknown>();
  const register = (providers: unknown[]) => {
    for (const entry of flatten(providers)) {
      const registration = resolved.get(entry);
      const provider = registration ? registration.provider : funcExtractForwardRef(entry);
      const token = registration ? registration.token : funcGetType(provider);
      ngMocksUniverse.touches.add(token);
      markProviderRecipe(provider, token, recipes);
    }
  };
  const visit = (entries: unknown[]) => {
    const wrappers: unknown[] = [];
    for (const entry of flatten(entries)) {
      // Each wrapper contributes providers, even when its module has already been registered.
      if (isNgModuleDefWithProviders(entry)) {
        wrappers.push((definitions.get(entry) ?? entry).providers ?? []);
      }
      const selected = funcGetType(entry);
      if (visited.has(selected)) {
        continue;
      }
      visited.add(selected);
      const module = getSourceOfMock(selected);
      // Replacement modules and standalone imports can bypass MockModule.
      const definition = definitions.get(module) ?? collectDeclarations(selected).NgModule;
      if (definition) {
        visit([...(definition.imports ?? []), ...(definition.exports ?? [])]);
        register(definition.providers ?? []);
      } else {
        const component = collectDeclarations(selected).Component;
        if (component?.imports) {
          // Kept standalone imports receive their TestBed overrides after provider discovery.
          const imports = flatten(component.imports)
            .map(funcExtractForwardRef)
            .filter(def => !ngMocksUniverse.isExcludedDef(def))
            .map(def => ngMocksUniverse.getBuildDeclaration(def));
          visit(imports);
        }
      }
    }
    register(wrappers);
  };
  visit(imports);
  return recipes;
};
