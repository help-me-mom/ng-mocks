import CoreDefStack from '../../common/core.def-stack';
import { flatten } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { collectEnvironmentModules } from '../../common/func.extract-deps';
import { isNgModuleDefWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import { resolveModuleEntry } from '../../common/func.resolve-module-entry';
import { getProviderRecipeKey, originalProvider, shareProviderRecipes } from '../../common/func.resolve-provider';
import ngMocksUniverse, { getDeclarationConfig } from '../../common/ng-mocks-universe';
import {
  markProviderRecipe,
  markServiceProvider,
  omittedMultiProviders,
  ProviderRecipes,
  touchProvider,
} from '../../mock-module/mark-providers';
import helperResolveProvider from '../../mock-service/helper.resolve-provider';
import { trackPrototype, trackValue } from '../../mock-service/helper.track-values';

import getModuleRecipes from './get-module-recipes';
import { nativeRootProviders } from './get-root-provider-keep-provider';
import { BuilderData, NgMeta } from './types';

// A factory method can call an inherited helper. Snapshot only the registrations
// that survived overrides, without reading the factory or unrelated getters.
const trackFactories = (recipes: ProviderRecipes) => {
  for (const entries of recipes.values()) {
    for (const { provider } of entries) {
      if ('useFactory' in provider && getProviderRecipeKey(provider, 'data') === 'useFactory') {
        const receiver = originalProvider(provider);
        trackValue(receiver, ['useFactory']);
        trackPrototype(Object.getPrototypeOf(receiver), ngMocksUniverse.config.get('ngMocksRemappedValues'));
      }
    }
  }
};

export default (
  ngModule: NgMeta,
  { keepDef, providerDef, mockDef }: BuilderData,
  resolutions: CoreDefStack<any, any>,
) => {
  const registrations = getModuleRecipes(ngModule.imports, providerDef);
  const { moduleProviders, nativeModules, recipes, kept, owners } = registrations;
  const supplied = new Set<object>();
  ngMocksUniverse.config.set('ngMocksProviderRecipes', { recipes, kept, owners, supplied });
  for (const entry of ngModule.imports) {
    if (isNgModuleDefWithProviders(entry) && entry.providers) {
      for (const token of omittedMultiProviders.get(entry.providers) ?? []) {
        ngMocksUniverse.config.get('ngMocksMulti').add(token);
      }
      entry.providers = [...entry.providers];
      shareProviderRecipes(entry.providers, moduleProviders);
      // A caller can edit the returned wrapper without changing the original request.
      trackValue(entry);
      trackValue(entry.providers);
      for (const provider of flatten(entry.providers)) {
        registrations.registerWrapper(entry.ngModule, resolveModuleEntry(provider));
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

  collectEnvironmentModules(providers, owners);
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
    // ngMocks.guts already supplied its root providers. Only replay these choices locally.
    if (
      ngMocksUniverse.touches.has(def) ||
      coreReflectProvidedIn(def) !== 'root' ||
      getDeclarationConfig(def).__ngMocksUseRecipe
    ) {
      continue;
    }

    ngModule.providers.push(helperResolveProvider(def, resolutions));
    ngMocksUniverse.touches.add(def);
  }

  trackFactories(recipes);
  trackFactories(ngMocksUniverse.config.get('ngMocksNodeRecipes'));
  return { moduleProviders, nativeModules, recipes };
};
