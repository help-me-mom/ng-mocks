import { flatten } from '../../common/core.helpers';
import funcGetType from '../../common/func.get-type';
import funcResolveProvider from '../../common/func.resolve-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import { BuilderData, BuilderRequest } from './types';

// Resolve forward references before comparing the cache or deciding which aliases to keep.
export default ({ providers, ...data }: BuilderRequest): BuilderData => {
  const providerDef: BuilderData['providerDef'] = new Map();
  const resolved = new Map<object, object>();
  for (const entry of providers) {
    if ('remove' in entry) {
      providerDef.delete(entry.remove);
      continue;
    }

    const provider = funcResolveProvider(entry.provider, resolved);
    const provide = funcGetType(provider);
    if (provider !== provide && provider.multi) {
      const previous = providerDef.get(provide);
      providerDef.set(provide, [...(Array.isArray(previous) ? previous : []), provider]);
    } else {
      providerDef.set(provide, provider);
    }
  }

  // Angular can share a multi instance across an import and a direct registration.
  // Exclude wrapper recipes before the cache reads their values.
  const moduleImports = data.moduleImports.map(({ ngModule, providers: entries }) => ({
    ngModule,
    providers:
      entries &&
      flatten(entries)
        .map(entry => funcResolveProvider(entry, resolved))
        .filter(provider => {
          const token = funcGetType(provider);
          return data.configDef.has(token)
            ? !data.excludeDef.has(token)
            : ngMocksUniverse.getResolution(token) !== 'exclude';
        }),
  }));
  return { ...data, moduleImports, providerDef };
};
