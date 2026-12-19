import CoreDefStack from '../../common/core.def-stack';
import { flatten } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { isNgModuleDefWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import { resolveModuleEntry } from '../../common/func.resolve-module-entry';
import { shareProviderRecipes } from '../../common/func.resolve-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { markProviderRecipe, markServiceProvider, touchProvider } from '../../mock-module/mark-providers';
import { trackValue } from '../../mock-service/helper.replace-with-mocks';
import helperResolveProvider from '../../mock-service/helper.resolve-provider';

import getModuleRecipes from './get-module-recipes';
import { nativeRootProviders } from './get-root-provider-keep-provider';
import { BuilderData, NgMeta } from './types';

export default (
  ngModule: NgMeta,
  { keepDef, providerDef, mockDef }: BuilderData,
  resolutions: CoreDefStack<any, any>,
) => {
  const registrations = getModuleRecipes(ngModule.imports, providerDef);
  const { moduleProviders, nativeModules, recipes } = registrations;
  const supplied = new Set<object>();
  ngMocksUniverse.config.set('ngMocksProviderRecipes', { recipes, kept: registrations.kept, supplied });
  for (const entry of ngModule.imports) {
    if (isNgModuleDefWithProviders(entry) && entry.providers) {
      entry.providers = [...entry.providers];
      shareProviderRecipes(entry.providers, moduleProviders);
      // A caller can edit the returned wrapper without changing the original request.
      trackValue(entry);
      trackValue(entry.providers);
      for (const provider of flatten(entry.providers)) {
        const selection = resolveModuleEntry(provider);
        markProviderRecipe(selection.value, selection.token, recipes, selection);
      }
    }
  }

  const providers = flatten(ngModule.providers);
  const requestedStart = providers.length;
  for (const requested of providerDef.values()) {
    const provider = Array.isArray(requested) ? [...requested] : requested;
    // build() copies the outer list. Callers can still edit a nested multi group.
    if (Array.isArray(provider)) {
      shareProviderRecipes(provider, moduleProviders);
      trackValue(provider);
    }
    ngModule.providers.push(provider);
    // Keep the resolved tokens for bookkeeping. Only Angular needs the original multi recipe.
    flatten(requested, providers);
  }

  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index];
    const provide = touchProvider(provider);
    // A supplied class requests its own constructor, even if a kept module used a factory for this token.
    const selected =
      index >= requestedStart && typeof provider === 'function'
        ? { provide, useClass: provider }
        : (nativeRootProviders.get(provider) ?? provider);
    // The builder has already grouped multi providers. Do not query their getters a second time.
    const multi = index >= requestedStart ? Array.isArray(providerDef.get(provide)) : undefined;
    const recipe = markProviderRecipe(selected, provide, recipes, undefined, multi);
    if (index >= requestedStart && recipe) {
      supplied.add(recipe);
    }

    // Directly kept classes and supplied providers bypass the module provider scan.
    if (index >= requestedStart || (provider === provide && keepDef.has(provide))) {
      markServiceProvider(provider, provide);
    }
  }

  for (const def of mockDef) {
    if (ngMocksUniverse.touches.has(def) || coreReflectProvidedIn(def) !== 'root') {
      continue;
    }

    ngModule.providers.push(helperResolveProvider(def, resolutions));
    ngMocksUniverse.touches.add(def);
  }

  return { moduleProviders, nativeModules, recipes };
};
