import { Provider } from '@angular/core';

import CoreDefStack from '../../common/core.def-stack';
import { flatten } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { isNgModuleDefWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import { resolveModuleEntry } from '../../common/func.resolve-module-entry';
import { getProviderSource } from '../../common/func.resolve-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { markProviderRecipe, markServiceProvider, touchProvider } from '../../mock-module/mark-providers';
import { trackValue } from '../../mock-service/helper.replace-with-mocks';
import helperResolveProvider from '../../mock-service/helper.resolve-provider';

import getModuleRecipes from './get-module-recipes';
import { nativeRootProviders } from './get-root-provider-keep-provider';
import { BuilderData, NgMeta } from './types';

const isMultiRecipe = (source: object): source is Provider =>
  'provide' in source && 'multi' in source && !!source.multi && !('useValue' in source) && !('useExisting' in source);

export default (
  ngModule: NgMeta,
  { keepDef, providerDef, mockDef }: BuilderData,
  resolutions: CoreDefStack<any, any>,
): Set<object> => {
  const { moduleProviders, recipes } = getModuleRecipes(ngModule.imports, providerDef);
  ngMocksUniverse.config.set('ngMocksProviderRecipes', recipes);
  // Angular uses a multi recipe as its instance key. Only share it with an active registration.
  const shareRecipe = <T extends object>(provider: T): T | Provider => {
    const source = getProviderSource(provider);
    return source && moduleProviders.has(source) && isMultiRecipe(source) ? source : provider;
  };
  for (const entry of ngModule.imports) {
    if (isNgModuleDefWithProviders(entry) && entry.providers) {
      entry.providers = entry.providers.map(shareRecipe);
      // A caller can edit the returned wrapper without changing the original request.
      trackValue(entry);
      trackValue(entry.providers);
      for (const provider of flatten(entry.providers)) {
        const { value, token } = resolveModuleEntry(provider);
        markProviderRecipe(value, token, recipes);
      }
    }
  }

  const providers = flatten(ngModule.providers);
  const requestedStart = providers.length;
  for (const requested of providerDef.values()) {
    const provider = Array.isArray(requested) ? requested.map(shareRecipe) : requested;
    // build() copies the outer list. Callers can still edit a nested multi group.
    if (Array.isArray(provider)) {
      trackValue(provider);
    }
    ngModule.providers.push(provider);
    // Keep the resolved tokens for bookkeeping. Only Angular needs the original multi recipe.
    flatten(requested, providers);
  }

  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index];
    const provide = touchProvider(provider);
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

  return moduleProviders;
};
