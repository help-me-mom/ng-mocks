import { flatten } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { AnyDeclaration, Type } from '../../common/core.types';
import { funcExtractDeps } from '../../common/func.extract-deps';
import { getNgType } from '../../common/func.get-ng-type';
import funcGetType from '../../common/func.get-type';
import { isStringOrInjectionToken } from '../../common/func.is-ng-injection-token';
import { ModuleEntry } from '../../common/func.resolve-module-entry';
import { getProviderSource } from '../../common/func.resolve-provider';
import { getActiveModule, getOverriddenModules } from '../../common/ng-mocks-template-overrides';
import ngMocksUniverse, { getDeclarationConfigKey } from '../../common/ng-mocks-universe';
import { ConfigDefaults } from '../config';

import initExcludeDef from './init-exclude-def';
import initKeepDef, { collectGlobalShallow } from './init-keep-def';
import initMockDeclarations from './init-mock-declarations';
import initModules from './init-modules';
import initReplaceDef from './init-replace-def';
import { createDependencyFilter } from './resolve-providers';
import { BuilderData } from './types';
import { withActiveDeclaration } from './with-active-declaration';

const shouldKeepReplacementDependency = (dependency: any): boolean => {
  const ngType = getNgType(dependency);

  // Replacement modules mostly contribute providers / tokens. Angular metadata
  // exposes them either as plain values (undefined type) or Injectables, and
  // both forms need to stay real after the replacement is applied.
  return ngType === undefined || ngType === 'Injectable';
};

// Replacement modules are special: their provider-like tokens should stay real.
// Otherwise ng-mocks can replace the module itself but still mock providers from
// the replacement, which breaks cases like HttpClientTestingModule.
const keepReplacementDependency = (resolutions: Map<any, string>, replacementDependency: any): void => {
  if (shouldKeepReplacementDependency(replacementDependency) && !resolutions.has(replacementDependency)) {
    resolutions.set(replacementDependency, 'keep');
  }
};

const addReplacementDependencies = (data: BuilderData, dependencies: Set<any>, resolutions: Map<any, string>) => {
  const { configDef, defValue, replaceDef } = data;
  const visited = new Set<AnyDeclaration<unknown>>();
  const pending = [...dependencies];
  // Resolve conditional standalone imports with the final module registrations.
  const include = createDependencyFilter(configDef, data.excludeDef, replaceDef);
  // Replacement metadata is left intact. Its imports still register providers
  // even when the builder excludes or replaces the same modules elsewhere.
  for (let index = 0; index < pending.length; index += 1) {
    const dependency = pending[index];
    const local = replaceDef.has(dependency);
    if (!local && (configDef.has(dependency) || ngMocksUniverse.getResolution(dependency) !== 'replace')) {
      continue;
    }
    const replacement = local ? defValue.get(dependency) : ngMocksUniverse.getBuildDeclaration(dependency);
    const children = funcExtractDeps(
      replacement,
      new Set(),
      'module',
      visited,
      (token, standaloneImport) => !standaloneImport || include(token),
      {
        consumers: ngMocksUniverse.config.get('ngMocksReplacementConsumers'),
        resolveModule: getActiveModule,
        resolveDeclaration: withActiveDeclaration,
      },
    );
    for (const child of children) {
      if (!dependencies.has(child)) {
        dependencies.add(child);
        pending.push(child);
      }
      keepReplacementDependency(resolutions, child);
    }
  }
  return visited;
};

const applyResolution = (data: BuilderData, dependency: any, resolutions: Map<any, string>): void => {
  const { configDef, defValue, excludeDef, keepDef, mockDef, replaceDef } = data;
  const resolution = ngMocksUniverse.getResolution(dependency);
  if (resolution === 'replace') {
    replaceDef.add(dependency);
    defValue.set(dependency, ngMocksUniverse.getBuildDeclaration(dependency));
  } else if (resolution === 'keep') {
    keepDef.add(dependency);
    // Replacement declarations can belong to a module kept during discovery.
    resolutions.set(dependency, resolution);
  } else if (resolution === 'exclude') {
    excludeDef.add(dependency);
  } else if (resolution === 'mock') {
    mockDef.add(dependency);
  } else if (ngMocksUniverse.touches.has(dependency)) {
    mockDef.add(dependency);
  }

  // A global policy on a nested module must preserve its visibility to the host.
  const replacement = defValue.get(dependency);
  const rootReplacement = configDef.get(replacement)?.onRoot && keepDef.has(replacement);
  const nestedModule =
    (resolution === 'keep' || resolution === 'mock' || (resolution === 'replace' && !rootReplacement)) &&
    getNgType(dependency) === 'NgModule';
  configDef.set(
    dependency,
    ngMocksUniverse.touches.has(dependency) || nestedModule
      ? { dependency: true, __internal: true }
      : resolution === 'keep'
        ? { __internal: true }
        : {},
  );
};

export default (data: BuilderData, defaultConfigs: ConfigDefaults) => {
  const { configDef, moduleImports, defValue, excludeDef, keepDef, mockDef, replaceDef } = data;
  ngMocksUniverse.flags.add('cachePipe');

  // collecting multi flags of providers.
  ngMocksUniverse.config.set('ngMocksMulti', new Set());
  // collecting all deps of providers.
  ngMocksUniverse.config.set('ngMocksModuleDefinitions', new Map());
  // An import can register the same recipe that the builder already resolved.
  const entries: Map<unknown, ModuleEntry> = ngMocksUniverse.config.get('mockNgDefResolver').moduleEntries;
  const supplied = new Set<unknown>();
  for (const provider of flatten([
    ...data.providerDef.values(),
    ...moduleImports.map(entry => entry.providers ?? []),
  ])) {
    supplied.add(provider);
    const source = getProviderSource(provider);
    if (source) {
      supplied.add(source);
      entries.set(source, { value: source, token: funcGetType(provider) });
    }
  }
  ngMocksUniverse.config.set('ngMocksNodeRecipes', new Map());
  // collecting all declarations of kept modules.
  ngMocksUniverse.config.set('ngMocksDepsSkip', new Set());
  const nodeProviders = new Set<AnyDeclaration<unknown>>();
  ngMocksUniverse.config.set('ngMocksNodeProviders', nodeProviders);
  ngMocksUniverse.config.set('ngMocksModuleServices', new Set());
  // flags to understand how to mock nested declarations.
  ngMocksUniverse.config.set('ngMocksDepsResolution', new Map());

  const dependencies = initKeepDef(keepDef, configDef, defaultConfigs);
  const resolutions: Map<any, string> = ngMocksUniverse.config.get('ngMocksDepsResolution');

  for (const dependency of dependencies) {
    ngMocksUniverse.touches.add(dependency);
  }

  const consumers = new Map<unknown, Set<unknown>>();
  for (const [dependency, [resolution]] of ngMocksUniverse.getDefaults()) {
    if (resolution === 'replace') {
      consumers.set(dependency, new Set());
    }
    if (resolution === 'mock' && isStringOrInjectionToken(dependency) && !data.providerDef.has(dependency)) {
      dependencies.add(dependency);
    }
  }

  // Retain excluded and replaced imports for cache invalidation without
  // resolving the providers of an inactive module.
  const shouldTraverse = createDependencyFilter(configDef, excludeDef, replaceDef);
  const visited = new Set<AnyDeclaration<unknown>>();
  const standaloneModules = new Set<Type<unknown>>();
  for (const source of replaceDef) {
    consumers.set(source, new Set());
  }
  ngMocksUniverse.config.set('ngMocksReplacementConsumers', consumers);
  const deferred = new Set<Type<unknown>>();
  const overridden = getOverriddenModules(true);
  const mocked = overridden.size > 0 ? new Set<Type<unknown>>() : undefined;
  for (const defs of [keepDef, mockDef, deferred]) {
    for (const dependency of defs) {
      dependencies.add(dependency);
    }
    for (const def of defs) {
      if (visited.has(def)) {
        continue;
      }
      funcExtractDeps(def, dependencies, true, visited, shouldTraverse, {
        consumers,
        // TestBed overrides target the original declaration. A generated mock has its own lists.
        keepDeclaration:
          overridden.size > 0
            ? (type, inherited) => {
                if (configDef.has(type) || type === def) {
                  return keepDef.has(type);
                }
                const resolution = ngMocksUniverse.getResolution(type);
                // Kept modules resolve first in initModules. Wait for a kept sibling
                // before reading the original lists of a shared implicit mock.
                if (!inherited && !resolution && overridden.has(type)) {
                  deferred.add(type);
                  return 'defer';
                }
                return resolution ? resolution === 'keep' : inherited && !ngMocksUniverse.touches.has(type);
              }
            : undefined,
        mocked,
        resolveDeclaration: overridden.size > 0 ? withActiveDeclaration : undefined,
        resolveModule: overridden.size > 0 ? getActiveModule : undefined,
        standaloneModules,
      });
    }
  }

  for (const dependency of replaceDef) {
    dependencies.add(dependency);
  }
  // Provider tokens are dependencies, but only declarations reached through
  // the declaration graph can also have a constructor in a view.
  for (const def of addReplacementDependencies(data, dependencies, resolutions)) {
    visited.add(def);
  }
  ngMocksUniverse.config.set('ngMocksVisitedDeclarations', visited);
  collectGlobalShallow(visited, configDef, defaultConfigs);

  // Once the dependency graph is complete, assign the final keep/mock/exclude/replace
  // behavior for each discovered dependency and persist it into ngMocksUniverse config.
  for (const dependency of dependencies) {
    if (configDef.has(dependency)) {
      continue;
    }

    applyResolution(data, dependency, resolutions);
  }

  // eslint-disable-next-line unicorn/no-useless-spread -- User config getters can change builder definitions during copying.
  for (const [k, v] of [...configDef]) {
    ngMocksUniverse.config.set(getDeclarationConfigKey(k), {
      ...defaultConfigs.get(k),
      ...v,
      defValue: defValue.get(k),
    });
  }

  initReplaceDef(replaceDef, defValue);
  initExcludeDef(excludeDef);

  // Retain nested mock classes for metadata resolution without adding them to the TestBed root.
  const mocksToInitialize = new Set(mockDef);
  initMockDeclarations(mocksToInitialize, defValue);

  const modules = initModules(keepDef, mocksToInitialize, replaceDef, moduleImports, standaloneModules);
  // Module registration removed shared tokens from this set. A node alone
  // cannot satisfy a request for the same root token outside that node.
  for (const token of nodeProviders) {
    ngMocksUniverse.config.get('ngMocksDepsSkip').delete(token);
    if (coreReflectProvidedIn(token) === 'root' || ngMocksUniverse.getDefaults().get(token)?.[0] === 'mock') {
      ngMocksUniverse.touches.delete(token);
    }
  }
  return { entriesByModule: modules, supplied };
};
