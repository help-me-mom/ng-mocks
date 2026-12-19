import { flatten } from '../../common/core.helpers';
import funcGetType from '../../common/func.get-type';
import funcResolveProvider from '../../common/func.resolve-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { createConfigDefaults, snapshotConfig } from '../config';

import { BuilderData, BuilderRequest, ResolvedBuilderData } from './types';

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
export default (
  { providers, ...data }: BuilderRequest,
  forwardRefs = new Map<unknown, unknown>(),
): ResolvedBuilderData => {
  const providerDef: BuilderData['providerDef'] = new Map();
  const resolved = new Map<object, object>();
  const resolve = (entry: unknown) => funcResolveProvider(entry, resolved, forwardRefs);
  for (const entry of providers) {
    if ('remove' in entry) {
      providerDef.delete(entry.remove);
      continue;
    }

    const provider = resolve(entry.provider);
    const provide = funcGetType(provider);
    if (provider !== provide && provider.multi) {
      const previous = providerDef.get(provide);
      if (Array.isArray(previous)) {
        previous.push(provider);
      } else {
        providerDef.set(provide, [provider]);
      }
    } else {
      providerDef.set(provide, provider);
    }
  }

  // Angular can share a multi instance across an import and a direct registration.
  // Exclude wrapper recipes before the cache reads their values.
  const include = createDependencyFilter(data.configDef, data.excludeDef);
  const moduleImports: BuilderData['moduleImports'] = [];
  for (const { ngModule, providers: entries } of data.moduleImports) {
    let providers: typeof entries;
    if (entries) {
      providers = [];
      for (const entry of flatten(entries)) {
        const provider = resolve(entry);
        if (include(funcGetType(provider))) {
          providers.push(provider);
        }
      }
    }
    moduleImports.push({ ngModule, providers });
  }
  // Compare and build with the same option values, even when a getter changes.
  const configDef: BuilderData['configDef'] = new Map();
  for (const [def, options] of data.configDef) {
    configDef.set(def, snapshotConfig(options));
  }
  return { ...data, configDef, defaultConfigs: createConfigDefaults(), moduleImports, providerDef, forwardRefs };
};
