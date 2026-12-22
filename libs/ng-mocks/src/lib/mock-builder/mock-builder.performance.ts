import { TestBed, TestBedStatic, TestModuleMetadata } from '@angular/core/testing';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import coreReflectProvidedIn from '../common/core.reflect.provided-in';
import { NG_MOCKS_ROOT_PROVIDERS } from '../common/core.tokens';
import { resolveForwardRef } from '../common/func.extract-forward-ref';
import { getNgType } from '../common/func.get-ng-type';
import funcGetType from '../common/func.get-type';
import { ModuleEntry } from '../common/func.resolve-module-entry';
import { originalProvider } from '../common/func.resolve-provider';
import { getTestModuleOptions } from '../common/ng-mocks-test-module-metadata';
import ngMocksUniverse from '../common/ng-mocks-universe';
import {
  getDeferredReset,
  resetFasterTestBed,
  restoreModuleOptions,
} from '../mock-helper/mock-helper.faster-overrides';
import { getStubDescriptors } from '../mock-helper/mock-helper.stub';
import helperMockService from '../mock-service/helper.mock-service';
import { hasChangedValues, TrackedValues } from '../mock-service/helper.track-values';
import { createSpyCache, SpyCache } from '../mock-service/spy-cache';

import { buildModule, cloneBuilderData, getBuilderState, MockBuilderPromise } from './mock-builder.promise';
import areEqualConfigParams from './performance/are-equal-config-params';
import areEqualMaps from './performance/are-equal-maps';
import areEqualProviders, { createProviderMatches, snapshotProvider } from './performance/are-equal-providers';
import areEqualSets from './performance/are-equal-sets';
import equalVariables from './performance/equal-variables';
import requiredMetadata from './performance/required-metadata';
import { getRootDependencySetting, RootDependencySettings } from './promise/get-root-dependency-policies';
import resolveProviders from './promise/resolve-providers';
import { BuilderData, ResolvedBuilderData } from './promise/types';
import { IMockBuilderResult } from './types';

type BeforeCompile = Set<(testBed: TestBedStatic) => void>;

// Retain the selected tokens in the snapshot. A later request gets its own resolution map.
const cloneConfig = ({ forwardRefs, ...data }: ResolvedBuilderData, beforeCC: BeforeCompile) => {
  const clone = cloneBuilderData(data);
  for (const [key, provider] of clone.providerDef) {
    clone.providerDef.set(key, snapshotProvider(provider, forwardRefs));
  }
  return {
    ...clone,
    beforeCC: new Set(beforeCC),
    wrapperSelections: new Map<object, ModuleEntry>(),
    defaults: new Map(ngMocksUniverse.getDefaults()),
  };
};

const getDefaultConfigs = (data: ResolvedBuilderData, buildConfig: BuilderData['configDef']) => {
  const defaults = new Map();
  for (const def of data.defaultConfigs.keys()) {
    if (buildConfig.has(def)) {
      const local = data.configDef.get(def) ?? buildConfig.get(def);
      // Like init-keep-def, inherit the default when an optional flag was forwarded.
      const { shallow, ...rest } = local;
      const effective = { ...data.defaultConfigs.get(def), ...rest };
      effective.shallow = shallow ?? effective.shallow;
      if (!areEqualConfigParams(effective, local)) {
        defaults.set(def, effective);
      }
    }
  }

  return defaults;
};

const getGlobalDefaults = (
  data: BuilderData,
  buildConfig: BuilderData['configDef'],
  providerDependencies: Set<unknown>,
  registered = ngMocksUniverse.getDefaults(),
) => {
  const defaults = new Map(registered);
  for (const def of registered.keys()) {
    if (data.configDef.has(def)) {
      defaults.delete(def);
      continue;
    }
    // Local providers and references in kept values are independent of TestBed overrides.
    if (def === NG_MOCKS_ROOT_PROVIDERS || providerDependencies.has(def)) {
      continue;
    }
    const type = getNgType(def);
    const declaration = type && type !== 'Injectable';
    // A multi provider appends to imported recipes instead of replacing them.
    const supplied = data.providerDef.get(def);
    const usedAsProvider = (!supplied || Array.isArray(supplied)) && (!declaration || coreReflectProvidedIn(def));
    if (!usedAsProvider && !(declaration && buildConfig.has(def))) {
      defaults.delete(def);
    }
  }

  return defaults;
};

interface CachedInstance {
  callbacks: Set<unknown>;
  overloads: unknown[][];
}

const matchesInstance = (def: unknown, { callbacks, overloads }: CachedInstance): boolean => {
  const current = ngMocksUniverse.configInstance.get(def)?.overloads || [];
  if (
    overloads.length !== current.length ||
    !areEqualSets(callbacks, ngMocksUniverse.getOverrides().get(def) ?? new Set())
  ) {
    return false;
  }
  for (let index = 0; index < overloads.length; index += 1) {
    if (!equalVariables(overloads[index], current[index])) {
      return false;
    }
  }

  return true;
};

// Two providers can instantiate the same mock under different customizations.
// In that case no single configuration can safely reuse both instances.
const trackInstance = (instances: Map<unknown, CachedInstance | undefined>, def: unknown) => {
  const previous = instances.get(def);
  if (!instances.has(def)) {
    instances.set(def, {
      callbacks: new Set(ngMocksUniverse.getOverrides().get(def)),
      overloads: [...(ngMocksUniverse.configInstance.get(def)?.overloads || [])],
    });
  } else if (previous && !matchesInstance(def, previous)) {
    instances.set(def, undefined);
  }
};

type CachedConfig = ReturnType<typeof cloneConfig> & {
  missingDependencyPolicy?: string;
  ngModule: TestModuleMetadata;
  moduleOptions?: TestModuleMetadata;
  promise?: Promise<IMockBuilderResult>;
  applyingCallbacks?: boolean;
  staleMetadata?: boolean;
  resetInstances?: () => void;
  instances?: Map<unknown, CachedInstance | undefined>;
  trackInstance?: (def: unknown) => void;
  spies?: SpyCache;
  partials?: Array<{ source: object; properties: ReturnType<typeof getStubDescriptors> }>;
  buildConfig: BuilderData['configDef'];
  defaultConfigs: ReturnType<typeof getDefaultConfigs>;
  dependencyRefs?: Map<unknown, unknown>;
  providerDependencies: Set<unknown>;
  nativeModules: Set<unknown>;
  moduleProviders: Set<object>;
  remappedValues: TrackedValues;
  instanceValues?: TrackedValues;
  rootDependencies: RootDependencySettings;
};

// A class can stay the same while a constructor parameter or node alias changes.
const matchesDependencyRefs = (cached: Map<unknown, unknown> | undefined, current: Map<unknown, unknown>): boolean => {
  if (!cached) {
    return false;
  }
  for (const [ref, token] of cached) {
    if (resolveForwardRef(ref, current) !== token) {
      return false;
    }
  }
  return true;
};

// A later wrapper can replace an earlier recipe. Compare all tokens before reading any dependencies.
const matchesImportTokens = ({ moduleImports, forwardRefs }: ResolvedBuilderData, cached: CachedConfig) => {
  if (moduleImports.length !== cached.moduleImports.length) {
    return false;
  }
  for (let index = 0; index < moduleImports.length; index += 1) {
    const { ngModule, providers } = moduleImports[index];
    const previous = cached.moduleImports[index];
    if (ngModule !== previous.ngModule || providers?.length !== previous.providers?.length) {
      return false;
    }
    if (providers && previous.providers) {
      for (let i = 0; i < providers.length; i += 1) {
        if (funcGetType(providers[i], forwardRefs) !== funcGetType(previous.providers[i], forwardRefs)) {
          return false;
        }
      }
    }
  }
  return true;
};

const matchesConfig = (data: ResolvedBuilderData, beforeCC: BeforeCompile, cached: CachedConfig): boolean => {
  if (cached.spies && !cached.spies.matches(helperMockService.mockFunction.customMockFunction)) {
    return false;
  }
  for (const { source, properties } of cached.partials ?? []) {
    if (!areEqualMaps(properties, getStubDescriptors(source), equalVariables)) {
      return false;
    }
  }
  if (cached.instances) {
    for (const [def, instance] of cached.instances) {
      if (!instance || !matchesInstance(def, instance)) {
        return false;
      }
    }
  }
  // Compare options only for declarations the cached module can actually instantiate.
  for (const [def, policy] of cached.rootDependencies) {
    if (policy !== getRootDependencySetting(def, data.configDef, data.defaultConfigs)) {
      return false;
    }
  }
  // A complete module can be reused regardless of the missing dependency policy.
  if (
    cached.missingDependencyPolicy !== undefined &&
    cached.missingDependencyPolicy !== ngMocksUniverse.global.get('flags').onMockBuilderMissingDependency
  ) {
    return false;
  }
  if (data.configDefault.dependency !== cached.configDefault.dependency || !areEqualSets(beforeCC, cached.beforeCC)) {
    return false;
  }
  for (const key of ['keepDef', 'replaceDef', 'excludeDef', 'mockDef'] as const) {
    if (!areEqualSets(data[key], cached[key])) {
      return false;
    }
  }
  if (hasChangedValues(cached.remappedValues) || (cached.instanceValues && hasChangedValues(cached.instanceValues))) {
    return false;
  }
  // A changed global keep can discard a factory before the next build needs its dependencies.
  if (
    !areEqualMaps(
      getGlobalDefaults(data, cached.buildConfig, cached.providerDependencies),
      cached.defaults,
      (a, b) => a[0] === b[0] && a[1] === b[1],
    )
  ) {
    return false;
  }
  const matches = createProviderMatches(cached.moduleProviders, data.forwardRefs, cached.wrapperSelections);
  const compareProviders = (previous: unknown, current: unknown) => areEqualProviders(previous, current, matches);
  if (
    !areEqualMaps(data.defValue, cached.defValue) ||
    !matchesImportTokens(data, cached) ||
    !areEqualMaps(data.providerDef, cached.providerDef, compareProviders)
  ) {
    return false;
  }
  for (let index = 0; index < data.moduleImports.length; index += 1) {
    if (!compareProviders(cached.moduleImports[index].providers, data.moduleImports[index].providers)) {
      return false;
    }
  }
  return (
    areEqualMaps(getDefaultConfigs(data, cached.buildConfig), cached.defaultConfigs, areEqualConfigParams) &&
    areEqualMaps(data.configDef, cached.configDef, areEqualConfigParams) &&
    matchesDependencyRefs(cached.dependencyRefs, data.forwardRefs)
  );
};

const compile = async (ngModule: TestModuleMetadata, current: CachedConfig): Promise<IMockBuilderResult> => {
  current.applyingCallbacks = ngMocksUniverse.global.has('bullet');
  try {
    const testBed: TestBedStatic = TestBed.configureTestingModule(ngModule) as never;
    // The snapshot excludes callbacks added during compilation.
    for (const callback of current.beforeCC) {
      callback(testBed);
    }
    // Ivy applies inherited overrides when compiling the derived declarations.
    await testBed.compileComponents();
    current.moduleOptions = getTestModuleOptions();
    return { testBed };
  } finally {
    current.applyingCallbacks = false;
  }
};

const build = (
  data: ResolvedBuilderData,
  beforeCC: BeforeCompile,
  discovery?: CoreDefStack<unknown, unknown>,
): TestModuleMetadata => {
  const global = ngMocksUniverse.global;

  // avoiding influences on cache when users extend the testing module.
  const cached: CachedConfig | undefined = global.get('builder:config');
  if (cached && !cached.staleMetadata && matchesConfig(data, beforeCC, cached)) {
    return requiredMetadata(cached.ngModule);
  }

  const clone = cloneConfig(data, beforeCC);
  const { resolved, wrapperProviders, moduleEntries, ...built } = buildModule(data, discovery);
  // Wait for the builder to select the wrapper recipes before reading their fields.
  const wrappers = { wrapperProviders, moduleEntries, wrapperSelections: clone.wrapperSelections };
  for (let index = 0; index < clone.moduleImports.length; index += 1) {
    const { ngModule, providers } = clone.moduleImports[index];
    if (!providers) {
      continue;
    }
    const snapshot = snapshotProvider(providers, data.forwardRefs, wrappers);
    clone.moduleImports[index] = { ngModule, providers: snapshot };
    // Mixed TestBed calls can register two wrappers in the same injector.
    // Preserve multi recipe identity across those calls as well as within a build.
    if (discovery) {
      for (const provider of flatten(snapshot)) {
        if (provider && typeof provider === 'object' && 'multi' in provider) {
          built.moduleProviders.add(originalProvider(provider));
        }
      }
    }
  }
  global.set('builder:config', {
    ...clone,
    ...built,
    buildConfig: resolved,
    defaults: getGlobalDefaults(clone, resolved, built.providerDependencies, clone.defaults),
    defaultConfigs: getDefaultConfigs(data, resolved),
  });

  // avoiding influences on cache when users extend the testing module.
  return requiredMetadata(built.ngModule);
};

const resetTestingModule = (retry: boolean) => {
  if (!retry) {
    console.warn('ngMocks.faster has zero effect due to changes in testing module between runs');
  }
  const { global } = ngMocksUniverse;
  if (global.get('bullet:reset') === 'applied') {
    global.delete('bullet:reset');
  } else {
    resetFasterTestBed();
  }
};

const compileTestBed = async (builder: MockBuilderPromise): Promise<IMockBuilderResult> => {
  const { request, beforeCC } = getBuilderState(builder);
  const data = resolveProviders(request);
  const global = ngMocksUniverse.global;
  const cached: CachedConfig | undefined = global.get('builder:config');
  const faster = global.has('bullet');
  // A rejected compilation clears its promise. A plain build never assigns one.
  const sameSetup = faster && cached && 'promise' in cached && matchesConfig(data, beforeCC, cached);
  if (sameSetup && cached.promise) {
    // On a fresh compilation the builder's options follow any earlier native setup.
    if (getDeferredReset()) {
      restoreModuleOptions(cached.moduleOptions);
    }
    // A native override after reuse belongs to the current module.
    global.delete('bullet:reset');
    return cached.promise;
  }

  if (faster && global.has('bullet:reset')) {
    resetTestingModule(!!sameSetup);
  }

  // A compilation callback can build another module. Only the current build owns this promise.
  const ngModule = build(data, beforeCC);
  const current: CachedConfig = global.get('builder:config');
  if (faster) {
    current.resetInstances = () => {
      const instances = new Map<unknown, CachedInstance | undefined>();
      current.instances = instances;
      current.trackInstance = def => trackInstance(instances, def);
      current.spies = createSpyCache();
      current.partials = [];
      // Factories copy their input again when a flush replaces the injector.
      current.instanceValues = new Map();
    };
    current.resetInstances();
  }
  current.promise = compile(ngModule, current).catch(error => {
    current.promise = undefined;
    throw error;
  });

  return current.promise;
};

export class MockBuilderPerformance extends MockBuilderPromise {
  public build(): TestModuleMetadata {
    const { request, beforeCC, discovery } = getBuilderState(this);
    return build(resolveProviders(request, discovery?.forwardRefs), beforeCC, discovery);
  }

  // eslint-disable-next-line unicorn/no-thenable
  public async then<TResult1 = IMockBuilderResult>(
    fulfill?: ((value: IMockBuilderResult) => PromiseLike<TResult1>) | undefined | null,
    reject?: ((reason: any) => PromiseLike<any>) | undefined | null,
  ): Promise<TResult1> {
    // Each caller can transform the compilation result independently.
    return compileTestBed(this).then(fulfill, reject);
  }
}
