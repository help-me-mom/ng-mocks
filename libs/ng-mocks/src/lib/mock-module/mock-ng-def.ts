import { NgModule, Provider } from '@angular/core';

import CoreDefStack, { DefResolutions } from '../common/core.def-stack';
import { flatten, isEnvironmentProviders } from '../common/core.helpers';
import { dependencyKeys, Type } from '../common/core.types';
import { getHostAliases, ModuleEntry, resolveModuleEntry, withMockResolver } from '../common/func.resolve-module-entry';
import { isModuleList, ModuleEntries, moduleEntries } from '../common/ng-mocks-module-overrides';
import ngMocksUniverse, { getDeclarationConfig } from '../common/ng-mocks-universe';
import { rememberGutsList, rememberGutsWrapper } from '../mock/check-guts-cache';
import { getProviderEntry, rememberProviderList } from '../mock/clone-providers';
import markExported from '../mock/mark-exported';

import createResolvers from './create-resolvers';
import markProviders from './mark-providers';

const resolveList = (
  data: unknown[],
  callback: (arg: unknown) => unknown,
  entries?: ModuleEntry[],
  references?: ReadonlyMap<unknown, unknown>,
  replacements?: ModuleEntries,
): unknown[] => {
  const result: unknown[] = [];
  for (const input of data) {
    if (Array.isArray(input)) {
      const group = resolveList(input, callback, entries, references);
      replacements?.push([input, group]);
      result.push(group);
      continue;
    }
    if (isEnvironmentProviders(input)) {
      const wrapper = { ɵproviders: resolveList(input.ɵproviders, callback, entries, references) };
      // TestBed compares the wrapper's other fields too. Copy them without invoking getters.
      for (const key of Object.keys(input)) {
        if (key !== 'ɵproviders') {
          Object.defineProperty(wrapper, key, Object.getOwnPropertyDescriptor(input, key)!);
        }
      }
      replacements?.push([input, wrapper]);
      result.push(wrapper);
      continue;
    }
    entries?.push(getProviderEntry(input));
    const item = callback(input);
    if (item) {
      // TestBed removes an unchanged forward reference by its original function.
      const resolved = references?.get(input) === item ? input : item;
      replacements?.push([input, resolved]);
      result.push(resolved);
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
      const entry = resolveModuleEntry(data);
      const def = entry.token;
      // A host wrapper can forward another directive without changing its list entry.
      if (entry.value !== def) {
        rememberGutsWrapper(data, entry);
      }
      const directive = resolve(def);
      if (!directive) {
        return undefined;
      }
      // The owner retains its exposed names even when the directive itself is kept.
      return entry.value === def ? directive : { directive, ...getHostAliases(entry) };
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
  keepGroups: boolean,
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
      // TestBed compares whole groups when removing entries from a kept module.
      const references = keepGroups && isModuleList(key) ? resolver.forwardRefs : undefined;
      const inputs = list && (references ? list : flatten(list));
      if (inputs && callback !== resolveProvider) {
        rememberGutsList(list, inputs === list ? flatten(list) : inputs);
      }
      const entries =
        key === 'providers' || key === 'viewProviders'
          ? (ngModule.wrapperEntries ?? rememberProviderList(list))
          : undefined;
      if (list?.length) {
        const origins: ModuleEntries | undefined = references ? [] : undefined;
        const resolved = resolveList(inputs, callback, entries, references, origins);
        if (origins) {
          moduleEntries.set(resolved, origins);
        }
        mockModuleDef[key] = resolved;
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
  const config = getDeclarationConfig(instance);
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
  const exported = new Set(flatten(mockModuleDef.exports ?? []));
  for (const def of flatten([ngModuleDef.imports || [], ngModuleDef.declarations || []])) {
    const mockDef = resolveDefForExport(def, resolve, correctExports, ngModule);
    if (!mockDef || exported.has(mockDef)) {
      continue;
    }

    exported.add(mockDef);
    change();
    mockModuleDef.exports = mockModuleDef.exports || [];
    mockModuleDef.exports.push(mockDef);
    moduleEntries.get(mockModuleDef.exports)?.push([def, mockDef]);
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
      const definition = processMeta(
        ngModuleDef,
        resolve,
        resolveProvider,
        !!ngMocksUniverse.config.get(ngModule)?.__ngMocksKeepModule,
      );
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
