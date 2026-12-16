import { IMockBuilderConfig, IMockBuilderConfigKeep } from '../mock-builder/types';

import coreConfig from './core.config';
import { AnyDeclaration } from './core.types';
import funcGetGlobal from './func.get-global';
import funcGetName from './func.get-name';

// Both package entries run in the same test environment. Initialize each shared setting once.
export const getGlobalState = <T>(key: string, create: () => T): T => {
  if (!ngMocksUniverse.global.has(key)) {
    ngMocksUniverse.global.set(key, create());
  }

  return ngMocksUniverse.global.get(key);
};

const globalMap = (key: string) => () => getGlobalState(key, () => new Map());

interface NgMocksUniverse {
  /**
   * the value can be:
   * - null - exclude
   * - undefined - delayed initialization
   * - value - the definition which should be used in tests: real value, replacement, mock.
   */
  builtDeclarations: Map<any, any>;
  builtProviders: Map<any, any>;
  cacheDeclarations: Map<any, any>;
  cacheProviders: Map<any, any>;
  config: Map<any, any>;
  configInstance: Map<any, any>;
  flags: Set<string>;
  getBuildDeclaration: (def: any) => any | undefined;
  getConfigMock: () => Map<any, IMockBuilderConfig & IMockBuilderConfigKeep>;
  getDefaults: () => Map<any, ['mock' | 'keep' | 'replace' | 'exclude', any?]>;
  getOverrides: () => Map<any, any>;
  getResolution: (def: any) => undefined | 'mock' | 'keep' | 'replace' | 'exclude';
  global: Map<any, any>;
  hasBuildDeclaration: (def: any) => boolean;
  isExcludedDef: (def: any) => boolean;
  isProvidedDef: (def: any) => boolean;
  touches: Set<AnyDeclaration<any> | string>;
  indexValue: number;
  index: () => number;
}

const global = funcGetGlobal();
global.ngMocksUniverse = global.ngMocksUniverse || {
  builtDeclarations: new Map(),
  builtProviders: new Map(),
  cacheDeclarations: new Map(),
  cacheProviders: new Map(),
  config: new Map(),
  configInstance: new Map(),
  flags: new Set(coreConfig.flags),
  global: new Map(),
  touches: new Set(),
  indexValue: 0,
};
const ngMocksUniverse: NgMocksUniverse = global.ngMocksUniverse;

getGlobalState('flags', () => ({
  // @deprecated and will be changed in A13 to 'throw'
  onMockBuilderMissingDependency: coreConfig.onMockBuilderMissingDependency,
  // @deprecated and will be changed in A13 to 'throw'
  onMockInstanceRestoreNeed: coreConfig.onMockInstanceRestoreNeed,
  // @deprecated and will be changed in A13 to 'throw'
  onTestBedFlushNeed: coreConfig.onTestBedFlushNeed,
}));

ngMocksUniverse.getOverrides = globalMap('overrides');
ngMocksUniverse.getDefaults = globalMap('defaults');
ngMocksUniverse.getConfigMock = globalMap('configMock');

// Internal settings and declaration options share this map. A string provider can name any setting.
export const getDeclarationConfigKey = (def: unknown) => (typeof def === 'string' ? `token:${def}` : def);
export const getDeclarationConfig = (def: unknown) => ngMocksUniverse.config.get(getDeclarationConfigKey(def));

export const getDefaultMocks = (def: unknown) => {
  const callbacks = ngMocksUniverse.getOverrides().get(def);
  // Only an instantiated mock can retain earlier customizations in a reused injector.
  const instances = ngMocksUniverse.global.get('builder:config')?.instances;
  if (instances && !instances.has(def)) {
    instances.set(def, {
      callbacks: new Set(callbacks),
      overloads: [...(ngMocksUniverse.configInstance.get(def)?.overloads || [])],
    });
  }

  return callbacks ? [...callbacks] : [];
};

const getDefaults = (def: any): [] | ['mock' | 'keep' | 'replace' | 'exclude', any?] => {
  {
    const defValue = ngMocksUniverse.getDefaults().get(def);
    if (defValue) {
      return defValue;
    }
  }

  {
    const defValue = typeof def === 'function' ? ngMocksUniverse.getDefaults().get(`@${funcGetName(def)}`) : undefined;
    if (defValue) {
      return defValue;
    }
  }

  return [];
};

ngMocksUniverse.getResolution = (def: any): undefined | 'mock' | 'keep' | 'replace' | 'exclude' => {
  const set = ngMocksUniverse.config.get('ngMocksDepsResolution');
  const value = set?.has(def) ? set.get(def) : getDefaults(def)[0];
  ngMocksUniverse.config.get('ngMocksGutsDependencies')?.set(def, value);

  return value;
};

ngMocksUniverse.getBuildDeclaration = (def: any): undefined | null | any => {
  if (ngMocksUniverse.builtDeclarations.has(def)) {
    return ngMocksUniverse.builtDeclarations.get(def);
  }
  const [mode, replacement] = getDefaults(def);

  if (mode === 'exclude') {
    return null;
  }
  if (!mode || mode === 'keep') {
    return def;
  }
  if (mode === 'replace') {
    return replacement;
  }
};

ngMocksUniverse.hasBuildDeclaration = (def: any): boolean => {
  if (ngMocksUniverse.builtDeclarations.has(def)) {
    // undefined means that we know about this declaration,
    // but its initialization is postponed at the moment.
    return ngMocksUniverse.builtDeclarations.get(def) !== undefined;
  }
  const [mode] = getDefaults(def);

  return !!mode && mode !== 'mock';
};

const hasBuildDeclaration = (def: any): boolean => ngMocksUniverse.hasBuildDeclaration(def);
const getBuildDeclaration = (def: any): any => ngMocksUniverse.getBuildDeclaration(def);

ngMocksUniverse.isExcludedDef = (def: any): boolean => {
  const resolution = ngMocksUniverse.getResolution(def);
  if (resolution) {
    return resolution === 'exclude';
  }

  return hasBuildDeclaration(def) && getBuildDeclaration(def) === null;
};

ngMocksUniverse.isProvidedDef = (def: any): boolean => hasBuildDeclaration(def) && getBuildDeclaration(def) !== null;

// excluding StoreDevtoolsModule by default
getGlobalState('defaults', () => new Map([['@StoreDevtoolsModule', ['exclude']]]));

ngMocksUniverse.index = () => {
  return ngMocksUniverse.indexValue++;
};

export default ((): NgMocksUniverse => ngMocksUniverse)();
