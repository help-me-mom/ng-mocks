import CoreDefStack from '../../common/core.def-stack';
import { extractDependency, flatten } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import funcGetType from '../../common/func.get-type';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { markServiceProvider } from '../../mock-module/mark-providers';
import helperResolveProvider from '../../mock-service/helper.resolve-provider';

import { BuilderData, NgMeta } from './types';

export default (
  ngModule: NgMeta,
  { keepDef, providerDef, mockDef }: BuilderData,
  resolutions: CoreDefStack<any, any>,
): void => {
  // Keep the original multi arrays in TestBed. A forwardRef can now resolve
  // to a different token than the one used as the providerDef key.
  const providers = flatten(ngModule.providers);
  const requestedStart = providers.length;
  for (const provider of providerDef.values()) {
    ngModule.providers.push(provider);
    flatten(provider, providers);
  }

  for (let index = 0; index < providers.length; index += 1) {
    const provider = providers[index];
    const provide = funcGetType(provider);
    ngMocksUniverse.touches.add(provide);

    // Directly kept classes and supplied providers bypass the module provider scan.
    if (index >= requestedStart || (provider === provide && keepDef.has(provide))) {
      markServiceProvider(provider, provide);
    }

    if (provide !== provider && (provider as any).deps) {
      extractDependency((provider as any).deps, ngMocksUniverse.config.get('ngMocksDeps'));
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
