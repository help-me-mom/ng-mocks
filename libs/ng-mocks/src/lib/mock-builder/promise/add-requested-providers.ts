import CoreDefStack from '../../common/core.def-stack';
import { flatten } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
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
): void => {
  // Keep the original multi arrays in TestBed. Track requested recipes
  // separately from earlier providers for the same token.
  const recipes = getModuleRecipes(ngModule.imports);
  ngMocksUniverse.config.set('ngMocksProviderRecipes', recipes);
  const providers = flatten(ngModule.providers);
  const requestedStart = providers.length;
  for (const provider of providerDef.values()) {
    // build() copies the outer list. Callers can still edit a nested multi group.
    if (Array.isArray(provider)) {
      trackValue(provider);
    }
    ngModule.providers.push(provider);
    flatten(provider, providers);
  }

  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index];
    const provide = touchProvider(provider);
    ngMocksUniverse.config.get('ngMocksNodeProviders').delete(provide);
    markProviderRecipe(nativeRootProviders.get(provider) ?? provider, provide, recipes);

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
};
