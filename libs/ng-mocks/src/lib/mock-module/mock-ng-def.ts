import { NgModule, Provider } from '@angular/core';

import CoreDefStack, { DefResolutions } from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import { dependencyKeys, Type } from '../common/core.types';
import { ModuleEntry, resolveModuleEntry, withMockResolver } from '../common/func.resolve-module-entry';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { getProviderEntry, rememberProviderList } from '../mock/clone-providers';
import markExported from '../mock/mark-exported';

import createResolvers from './create-resolvers';
import markProviders from './mark-providers';

const flatToExisting = <T, R>(data: T | T[], callback: (arg: T) => R | undefined, entries?: ModuleEntry[]): R[] => {
  const result: R[] = [];
  for (const input of flatten(data)) {
    entries?.push(getProviderEntry(input));
    const item = callback(input);
    if (item) {
      result.push(item);
    }
  }
  return result;
};

const configureProcessMetaKeys = (
  resolve: (def: any) => any,
  resolveProvider: (def: Provider) => any,
): Array<[dependencyKeys, (def: any) => any]> => [
  ['declarations', resolve],
  [
    'hostDirectives',
    <T>(data: T) => {
      const def = resolveModuleEntry(data).token;
      const directive = resolve(def);
      if (!directive) {
        return undefined;
      }
      return directive === def
        ? data
        : data == def
          ? directive
          : {
              ...data,
              directive,
            };
    },
  ],
  ['imports', resolve],
  ['entryComponents', resolve],
  ['bootstrap', resolve],
  ['providers', resolveProvider],
  ['viewProviders', resolveProvider],
  ['exports', resolve],
  ['schemas', v => v],
];

const processMeta = <
  T extends Partial<Record<dependencyKeys, any>> & {
    skipMarkProviders?: boolean;
    wrapperEntries?: ModuleEntry[];
  },
>(
  ngModule: T,
  resolve: (def: any) => any,
  resolveProvider: (def: Provider) => any,
): Partial<T> => {
  const mockModuleDef: Partial<T> = {};
  const keys = configureProcessMetaKeys(resolve, resolveProvider);
  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  const parent = resolver.afterImports;
  const afterImports: Array<() => void> = [];

  const cachePipe = ngMocksUniverse.flags.has('cachePipe');
  if (!cachePipe) {
    ngMocksUniverse.flags.add('cachePipe');
  }
  try {
    for (const [key, callback] of keys) {
      // Routes need local mock classes before imports. Class providers need both sets of declarations.
      resolver.afterImports = key === 'declarations' ? afterImports : undefined;
      const list = ngModule[key];
      const entries =
        key === 'providers' || key === 'viewProviders'
          ? (ngModule.wrapperEntries ?? rememberProviderList(list))
          : undefined;
      if (list?.length) {
        mockModuleDef[key] = flatToExisting(list, callback, entries);
      }
      if (key === 'imports') {
        for (const update of afterImports) {
          update();
        }
      }
    }
    if (!ngModule.skipMarkProviders) {
      markProviders(mockModuleDef.providers);
      markProviders(mockModuleDef.viewProviders);
    }

    return mockModuleDef;
  } finally {
    resolver.afterImports = parent;
    if (!cachePipe) {
      ngMocksUniverse.flags.delete('cachePipe');
    }
  }
};

const resolveDefForExport = (
  def: any,
  resolve: (def: any) => any,
  correctExports: boolean,
  ngModule?: Type<any>,
): Type<any> | undefined => {
  const moduleConfig = ngMocksUniverse.config.get(ngModule) || {};
  const instance = resolveModuleEntry(def).token;
  const mockDef = resolve(instance);
  if (!mockDef) {
    return undefined;
  }

  // If we export a declaration, then we have to export its module too.
  const config = ngMocksUniverse.config.get(instance);
  if (config?.export && ngModule && !moduleConfig.export) {
    ngMocksUniverse.config.set(ngModule, {
      ...moduleConfig,
      export: true,
    });
  }

  if (correctExports && !moduleConfig.exportAll && !config?.export) {
    return undefined;
  }

  markExported(instance, ngModule);

  return mockDef;
};

const skipAddExports = (mockDef: any, mockModuleDef: NgModule): mockDef is undefined =>
  !mockDef || (!!mockModuleDef.exports && mockModuleDef.exports.indexOf(mockDef) !== -1);

// if we are in the skipMock mode we need to export only the default exports.
// if we are in the correctModuleExports mode we need to export only default exports.
const addExports = (
  resolve: (def: any) => any,
  change: () => void,
  ngModuleDef: NgModule,
  mockModuleDef: NgModule,
  ngModule?: Type<any>,
): void => {
  const correctExports = ngMocksUniverse.flags.has('skipMock') || ngMocksUniverse.flags.has('correctModuleExports');
  for (const def of flatten([ngModuleDef.imports || [], ngModuleDef.declarations || []])) {
    const mockDef = resolveDefForExport(def, resolve, correctExports, ngModule);
    if (skipAddExports(mockDef, mockModuleDef)) {
      continue;
    }

    change();
    mockModuleDef.exports = mockModuleDef.exports || [];
    mockModuleDef.exports.push(mockDef);
  }
};

export default <
  T extends NgModule & {
    hostDirectives?: Array<any>;
    skipMarkProviders?: boolean;
    skipExports?: boolean;
  },
>(
  ngModuleDef: T,
  ngModule?: Type<any>,
) =>
  withMockResolver<[boolean, Partial<T>, DefResolutions<any, any>]>(() => {
    const resolver: CoreDefStack<any, any> = ngMocksUniverse.config.get('mockNgDefResolver');
    let changed = !ngMocksUniverse.flags.has('skipMock');
    const change = (flag = true) => {
      changed = changed || flag;
    };
    const [mockModuleDef, resolutions] = resolver.capture(() => {
      const { resolve, resolveProvider } = createResolvers(change, resolver, ngModule);
      const definition = processMeta(ngModuleDef, resolve, resolveProvider);
      if (!ngModuleDef.skipExports) {
        addExports(resolve, change, ngModuleDef, definition, ngModule);
      }
      for (const def of ngModule && definition.exports ? (flatten(definition.exports) as Array<any>) : []) {
        markExported(def, ngModule);
      }

      return definition;
    });

    resolver.include(resolutions);
    return [changed, mockModuleDef, resolutions];
  });
