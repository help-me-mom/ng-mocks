import { NgModule, Provider } from '@angular/core';

import CoreDefStack, { DefResolutions } from '../common/core.def-stack';
import { flatten, isEnvironmentProviders } from '../common/core.helpers';
import { dependencyKeys, Type } from '../common/core.types';
import { isNgDef } from '../common/func.is-ng-def';
import { isStandalone } from '../common/func.is-standalone';
import { getHostAliases, ModuleEntry, resolveModuleEntry, withMockResolver } from '../common/func.resolve-module-entry';
import { isModuleList, ModuleEntries, moduleEntries } from '../common/ng-mocks-module-overrides';
import { generatedEntries } from '../common/ng-mocks-module-registrations';
import ngMocksUniverse, { getDeclarationConfig } from '../common/ng-mocks-universe';
import { rememberGutsList, rememberGutsWrapper } from '../mock/check-guts-cache';
import { getProviderEntry, rememberProviderList } from '../mock/clone-providers';
import markExported from '../mock/mark-exported';

import createResolvers from './create-resolvers';
import getReplacementModule, { findReplacementOwner, sharedReplacement } from './get-replacement-module';
import markProviders, { omittedMultiProviders } from './mark-providers';

const resolveList = (
  data: unknown[],
  callback: (arg: unknown) => unknown,
  entries?: ModuleEntry[],
  replacements?: ModuleEntries,
): unknown[] => {
  const result: unknown[] = [];
  for (const input of data) {
    if (Array.isArray(input)) {
      const group = resolveList(input, callback, entries);
      generatedEntries.set(group, { group: input, original: input, entries: group });
      replacements?.push([input, group]);
      result.push(group);
      continue;
    }
    if (isEnvironmentProviders(input)) {
      const original = input.ɵproviders;
      const wrapper = { ɵproviders: resolveList(original, callback, entries) };
      generatedEntries.set(wrapper, { group: input, original, entries: wrapper.ɵproviders });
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
      if (entries && typeof item === 'object' && item !== entries[entries.length - 1].value) {
        generatedEntries.set(item, entries[entries.length - 1]);
      }
      // Match removals against the original forward reference. Angular needs only its resolved value.
      replacements?.push([input, item]);
      result.push(item);
    }
  }
  return result;
};

const configureProcessMetaKeys = (
  resolve: (def: any) => any,
  resolveProvider: (def: Provider) => any,
  extraImports: ModuleEntries,
  change: () => void,
  original: NgModule,
  scope: NgModule,
  isReplacement: (input: unknown, selected: unknown) => boolean,
  owner?: Type<unknown>,
): Array<[dependencyKeys, (def: any) => any]> => [
  [
    'declarations',
    input => {
      const selected = resolve(input);
      // A kept sibling can already declare and export the replacement.
      const dependency = isReplacement(input, selected)
        ? isStandalone(selected)
          ? selected
          : findReplacementOwner(selected, { consumer: owner })
        : owner && selected && ngMocksUniverse.flags.has('skipMock') && sharedReplacement(owner, original, selected);
      if (dependency) {
        change();
        extraImports.push([input, dependency]);
        return undefined;
      }
      return selected;
    },
  ],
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
      if (entry.value === def) {
        return directive;
      }
      const host = { directive, ...getHostAliases(entry) };
      generatedEntries.set(host, { ...entry, token: directive });
      return host;
    },
  ],
  [
    'imports',
    input => {
      const selected = resolve(input);
      if (isReplacement(input, selected) && !isNgDef(selected, 'm') && !isStandalone(selected)) {
        // A local declaration is already in scope. Importing its owner would import this module again.
        if (flatten<unknown>(scope.declarations ?? []).indexOf(selected) !== -1) {
          return undefined;
        }
        return getReplacementModule(selected);
      }
      return selected;
    },
  ],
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
  resolveProvider: ReturnType<typeof createResolvers>['resolveProvider'],
  change: () => void,
  owner?: Type<unknown>,
): Partial<T> => {
  const keepGroups = !!owner && ngMocksUniverse.flags.has('skipMock');
  const mockModuleDef: Partial<T> = {};
  const resolver: CoreDefStack<unknown, unknown> = ngMocksUniverse.config.get('mockNgDefResolver');
  const extraImports: ModuleEntries = [];
  const keys = configureProcessMetaKeys(
    resolve,
    resolveProvider,
    extraImports,
    change,
    ngModule,
    mockModuleDef,
    (input, selected) => {
      if (selected === input || typeof selected !== 'function') {
        return false;
      }
      // Reuse the resolved reference. Only explicit replacements can change the standalone flag.
      const source = resolver.forwardRefs.get(input) ?? input;
      return ngMocksUniverse.getResolution(source) === 'replace';
    },
    owner,
  );
  const parent = resolver.afterImports;
  const root = resolver.rootModule;
  resolver.rootModule ??= ngModule;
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
      const grouped = keepGroups && isModuleList(key);
      const inputs = list && (grouped ? list : flatten(list));
      if (inputs && callback !== resolveProvider) {
        rememberGutsList(list, inputs);
      }
      const entries =
        key === 'providers' || key === 'viewProviders'
          ? (ngModule.wrapperEntries ?? rememberProviderList(list))
          : undefined;
      if (list?.length) {
        const origins: ModuleEntries | undefined = grouped ? [] : undefined;
        const omittedMulti = owner && key === 'providers' ? new Set<unknown>() : undefined;
        const select =
          callback === resolveProvider
            ? (input: unknown) => resolveProvider(input, key === 'viewProviders', omittedMulti)
            : callback;
        const resolved = resolveList(inputs, select, entries, origins);
        if (omittedMulti?.size) {
          omittedMultiProviders.set(resolved, omittedMulti);
        }
        if (origins) {
          moduleEntries.set(resolved, origins);
        }
        mockModuleDef[key] = resolved;
      }
      if (key === 'imports') {
        if (extraImports.length > 0) {
          const imports: unknown[] = (mockModuleDef.imports ??= []);
          for (const entry of extraImports) {
            if (imports.indexOf(entry[1]) === -1) {
              imports.push(entry[1]);
              moduleEntries.get(imports)?.push(entry);
            }
          }
        }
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
    resolver.rootModule = root;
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

  if (correctExports && !moduleConfig.exportAll && !config?.export && !moduleConfig.__ngMocksExports?.has(instance)) {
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
      const definition = processMeta(ngModuleDef, resolve, resolveProvider, change, ngModule);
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
