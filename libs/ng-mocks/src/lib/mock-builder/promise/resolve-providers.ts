import { flatten } from '../../common/core.helpers';
import funcGetType from '../../common/func.get-type';
import funcResolveProvider from '../../common/func.resolve-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { ConfigDefaults, createConfigDefaults, snapshotConfig } from '../config';

import parseMockArguments, { defaultMock } from './parse-mock-arguments';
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

// Chained options customize a root without discarding its role in the initial request.
const resolveConfig = (
  data: Omit<BuilderRequest, 'providers'>,
  roots: BuilderRequest['roots'],
  defaults: ConfigDefaults,
) => {
  const result: BuilderData['configDef'] = new Map();
  for (const [def, options] of data.configDef) {
    // Resolve initially empty records on the copy, so repeated builds can see later edits.
    const pending = data.pendingMocks?.has(def) && parseMockArguments(def, options, undefined);
    if (pending && pending.mock !== defaultMock) {
      data.defValue.set(def, pending.mock);
    }
    const config = snapshotConfig(pending ? (pending.config ?? {}) : options)!;
    const root = roots?.get(def);
    if (root?.shallow !== undefined && data.keepDef.has(def)) {
      // A directly kept service uses shallow: false for runtime inject() dependencies.
      config.shallow ??= root.shallow;
    }
    if (root?.exportAll && data.mockDef.has(def)) {
      config.exportAll ??= true;
    }
    const inherited = !root && defaults.get(def);
    if (inherited) {
      config.dependency ??= inherited.dependency;
      config.export ??= inherited.export;
    }
    if (!root && data.configDefault.dependency) {
      config.dependency ??= !config.export;
    } else if (!config.dependency) {
      config.export ??= true;
    }
    result.set(def, config);
  }
  return result;
};

// Resolve forward references before comparing the cache or deciding which aliases to keep.
export default (
  { providers, roots, ...data }: BuilderRequest,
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
  const defaultConfigs = createConfigDefaults();
  if (data.pendingMocks?.size) {
    data.defValue = new Map(data.defValue);
  }
  const configDef = resolveConfig(data, roots, defaultConfigs);
  return { ...data, configDef, defaultConfigs, moduleImports, providerDef, forwardRefs };
};
