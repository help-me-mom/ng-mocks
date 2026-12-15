import { flatten } from '../../common/core.helpers';
import funcGetType from '../../common/func.get-type';
import funcResolveProvider from '../../common/func.resolve-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import { BuilderData, BuilderRequest } from './types';

// Explicit builder choices take precedence before the local resolutions are installed.
export const createDependencyFilter =
  (configDef: ReadonlyMap<unknown, unknown>, excludeDef: ReadonlySet<unknown>, replaceDef?: ReadonlySet<unknown>) =>
  (token: unknown): boolean => {
    if (configDef.has(token)) {
      return !excludeDef.has(token) && !replaceDef?.has(token);
    }
    const resolution = ngMocksUniverse.getResolution(token);
    return resolution !== 'exclude' && (!replaceDef || resolution !== 'replace');
  };

// Resolve forward references before comparing the cache or deciding which aliases to keep.
export default ({ providers, ...data }: BuilderRequest): BuilderData => {
  const providerDef: BuilderData['providerDef'] = new Map();
  const resolved = new Map<object, object>();
  let forwardedProviders: BuilderData['forwardedProviders'];
  const resolve = (entry: unknown) => {
    if (typeof entry === 'function' && forwardedProviders?.has(entry)) {
      return forwardedProviders.get(entry);
    }
    const provider = funcResolveProvider(entry, resolved);
    if (typeof entry === 'function' && entry !== provider) {
      forwardedProviders ??= new Map();
      forwardedProviders.set(entry, provider);
    }
    return provider;
  };
  for (const entry of providers) {
    if ('remove' in entry) {
      providerDef.delete(entry.remove);
      continue;
    }

    const provider = resolve(entry.provider);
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
  const include = createDependencyFilter(data.configDef, data.excludeDef);
  const moduleImports = data.moduleImports.map(({ ngModule, providers: entries }) => ({
    ngModule,
    providers:
      entries &&
      flatten(entries)
        .map(resolve)
        .filter(provider => include(funcGetType(provider))),
  }));
  return { ...data, moduleImports, providerDef, forwardedProviders };
};
