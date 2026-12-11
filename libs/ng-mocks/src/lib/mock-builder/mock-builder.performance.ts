import { TestBed, TestBedStatic, TestModuleMetadata } from '@angular/core/testing';

import coreReflectProvidedIn from '../common/core.reflect.provided-in';
import { NG_MOCKS_ROOT_PROVIDERS } from '../common/core.tokens';
import { getNgType } from '../common/func.get-ng-type';
import ngMocksUniverse from '../common/ng-mocks-universe';

import { MockBuilderPromise } from './mock-builder.promise';
import areEqualConfigParams from './performance/are-equal-config-params';
import areEqualMaps from './performance/are-equal-maps';
import areEqualProviders from './performance/are-equal-providers';
import areEqualSets from './performance/are-equal-sets';
import requiredMetadata from './performance/required-metadata';
import { getRootDependencySetting, RootDependencySettings } from './promise/get-root-dependency-policies';
import { BuilderData } from './promise/types';
import { IMockBuilderResult } from './types';

type BeforeCompile = Set<(testBed: TestBedStatic) => void>;

const cloneConfig = (data: BuilderData, beforeCC: BeforeCompile) => ({
  beforeCC: new Set(beforeCC),
  configDef: new Map(data.configDef),
  defProviders: new Map(data.defProviders),
  defValue: new Map(data.defValue),
  excludeDef: new Set(data.excludeDef),
  keepDef: new Set(data.keepDef),
  mockDef: new Set(data.mockDef),
  providerDef: new Map(data.providerDef),
  replaceDef: new Set(data.replaceDef),
  defaults: new Map(ngMocksUniverse.getDefaults()),
  defaultConfigs: new Map(ngMocksUniverse.getConfigMock()),
});

const getDefaultConfigs = (buildConfig: BuilderData['configDef'], registered = ngMocksUniverse.getConfigMock()) => {
  const defaults = new Map();
  for (const [def, options] of registered) {
    if (buildConfig.has(def)) {
      const local = buildConfig.get(def);
      const effective = { ...options, ...local };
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
  registered = ngMocksUniverse.getDefaults(),
) => {
  const defaults = new Map(registered);
  for (const def of registered.keys()) {
    const type = getNgType(def);
    const declaration = type && type !== 'Injectable';
    const usedAsDeclaration = declaration && buildConfig.has(def);
    // An injector can request a provider outside the declaration graph.
    const usedAsProvider = !data.providerDef.has(def) && (!declaration || coreReflectProvidedIn(def));
    if (data.configDef.has(def) || (!usedAsDeclaration && !usedAsProvider && def !== NG_MOCKS_ROOT_PROVIDERS)) {
      defaults.delete(def);
    }
  }

  return defaults;
};

type CachedConfig = ReturnType<typeof cloneConfig> & {
  buildConfig: BuilderData['configDef'];
  rootDependencies: RootDependencySettings;
};

const matchesConfig = (data: BuilderData, beforeCC: BeforeCompile, cached: CachedConfig): boolean => {
  // Compare options only for declarations the cached module can actually instantiate.
  for (const [def, policy] of cached.rootDependencies) {
    if (policy !== getRootDependencySetting(def, data.configDef)) {
      return false;
    }
  }
  if (!areEqualSets(beforeCC, cached.beforeCC)) {
    return false;
  }
  for (const key of ['keepDef', 'replaceDef', 'excludeDef', 'mockDef'] as const) {
    if (!areEqualSets(data[key], cached[key])) {
      return false;
    }
  }
  return (
    areEqualMaps(data.defValue, cached.defValue) &&
    areEqualMaps(data.providerDef, cached.providerDef, areEqualProviders) &&
    areEqualMaps(data.defProviders, cached.defProviders, areEqualProviders) &&
    areEqualMaps(
      getGlobalDefaults(data, cached.buildConfig),
      cached.defaults,
      (a, b) => a[0] === b[0] && a[1] === b[1],
    ) &&
    areEqualMaps(getDefaultConfigs(cached.buildConfig), cached.defaultConfigs, areEqualConfigParams) &&
    areEqualMaps(data.configDef, cached.configDef, areEqualConfigParams)
  );
};

export class MockBuilderPerformance extends MockBuilderPromise {
  public build(): TestModuleMetadata {
    const global = ngMocksUniverse.global;
    const data = this.buildConfig.requested;

    // avoiding influences on cache when users extend the testing module.
    if (
      global.has('builder:module') &&
      global.has('builder:config') &&
      matchesConfig(data, this.beforeCC, global.get('builder:config'))
    ) {
      return requiredMetadata(global.get('builder:module'));
    }

    // removal of cached promise in case of mismatch
    global.delete('builder:promise');

    const clone = cloneConfig(data, this.beforeCC);
    const ngModule = super.build();
    global.set('builder:config', {
      ...clone,
      buildConfig: this.buildConfig.resolved,
      rootDependencies: this.buildConfig.rootDependencies,
      defaults: getGlobalDefaults(data, this.buildConfig.resolved, clone.defaults),
      defaultConfigs: getDefaultConfigs(this.buildConfig.resolved, clone.defaultConfigs),
    });
    global.set('builder:module', ngModule);

    // avoiding influences on cache when users extend the testing module.
    return requiredMetadata(ngModule);
  }

  // eslint-disable-next-line unicorn/no-thenable
  public async then<TResult1 = IMockBuilderResult>(
    fulfill?: ((value: IMockBuilderResult) => PromiseLike<TResult1>) | undefined | null,
    reject?: ((reason: any) => PromiseLike<never>) | undefined | null,
  ): Promise<TResult1> {
    const global = ngMocksUniverse.global;

    const flags =
      global.has('bullet') &&
      global.has('builder:promise') &&
      global.has('builder:module') &&
      global.has('builder:config');
    if (flags && matchesConfig(this.buildConfig.requested, this.beforeCC, global.get('builder:config'))) {
      return global.get('builder:promise').then(fulfill, reject);
    }

    // we need to reset testing module in case if we are in bullet mode but current module does not match.
    if (global.has('bullet') && global.has('bullet:reset')) {
      console.warn('ngMocks.faster has zero effect due to changes in testing module between runs');
      global.delete('bullet');
      TestBed.resetTestingModule();
      global.set('bullet', true);
    }

    const promise = super.then(fulfill, reject);
    global.set('builder:promise', promise);

    return promise;
  }
}
