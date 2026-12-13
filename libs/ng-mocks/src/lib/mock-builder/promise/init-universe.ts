import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { AnyDeclaration } from '../../common/core.types';
import { funcExtractDeps } from '../../common/func.extract-deps';
import { getNgType } from '../../common/func.get-ng-type';
import { isNgInjectionToken } from '../../common/func.is-ng-injection-token';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import initExcludeDef from './init-exclude-def';
import initKeepDef from './init-keep-def';
import initMockDeclarations from './init-mock-declarations';
import initModules from './init-modules';
import initReplaceDef from './init-replace-def';
import { BuilderData } from './types';

type DependencyDefs = Array<any> | Set<any>;

// Collect nested dependencies for the passed declarations / modules.
// The optional callback lets replacement logic mark discovered tokens for a
// specific resolution while the graph is traversed only once.
const addDependencies = (
  dependencies: Set<any>,
  defs: DependencyDefs,
  onDependency?: (dependency: any) => void,
): void => {
  const visited = new Set<any>();
  for (const def of defs) {
    const extractedDependencies = funcExtractDeps(def, new Set(), true, visited);
    for (const dependency of extractedDependencies) {
      dependencies.add(dependency);
      onDependency?.(dependency);
    }
  }
};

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

const addDefinitionsAndDependencies = (dependencies: Set<any>, defs: Set<any>): void => {
  for (const dependency of defs) {
    dependencies.add(dependency);
  }

  addDependencies(dependencies, defs);
};

const applyResolution = (
  dependency: any,
  configDef: Map<any, any>,
  defValue: Map<any, any>,
  excludeDef: Set<any>,
  keepDef: Set<any>,
  mockDef: Set<any>,
  replaceDef: Set<any>,
  dependencies: Set<any>,
  resolutions: Map<any, string>,
): void => {
  const resolution = ngMocksUniverse.getResolution(dependency);
  if (resolution === 'replace') {
    // Store the replacement and scan both sides of the pair immediately so the
    // final resolution pass sees the replacement-provided dependencies too.
    const replacement = ngMocksUniverse.getBuildDeclaration(dependency);
    replaceDef.add(dependency);
    defValue.set(dependency, replacement);
    addDependencies(dependencies, [dependency, replacement], replacementDependency =>
      keepReplacementDependency(resolutions, replacementDependency),
    );
  } else if (resolution === 'keep') {
    keepDef.add(dependency);
  } else if (resolution === 'exclude') {
    excludeDef.add(dependency);
  } else if (resolution === 'mock') {
    mockDef.add(dependency);
  } else if (ngMocksUniverse.touches.has(dependency)) {
    mockDef.add(dependency);
  }

  // A global policy on a nested module must preserve its visibility to the host.
  const nestedModule = (resolution === 'keep' || resolution === 'mock') && getNgType(dependency) === 'NgModule';
  configDef.set(
    dependency,
    ngMocksUniverse.touches.has(dependency) || nestedModule
      ? { dependency: true, __internal: true }
      : resolution === 'keep'
        ? { __internal: true }
        : {},
  );
};

export default ({
  configDef,
  moduleImports,
  defValue,
  excludeDef,
  keepDef,
  mockDef,
  replaceDef,
}: BuilderData): ReturnType<typeof initModules> => {
  ngMocksUniverse.flags.add('cachePipe');

  // collecting multi flags of providers.
  ngMocksUniverse.config.set('ngMocksMulti', new Set());
  // collecting all deps of providers.
  ngMocksUniverse.config.set('ngMocksDeps', new Set());
  // collecting all declarations of kept modules.
  ngMocksUniverse.config.set('ngMocksDepsSkip', new Set());
  const nodeProviders = new Set<AnyDeclaration<unknown>>();
  ngMocksUniverse.config.set('ngMocksNodeProviders', nodeProviders);
  ngMocksUniverse.config.set('ngMocksModuleServices', new Set());
  // flags to understand how to mock nested declarations.
  ngMocksUniverse.config.set('ngMocksDepsResolution', new Map());

  const dependencies = initKeepDef(keepDef, configDef);
  const resolutions: Map<any, string> = ngMocksUniverse.config.get('ngMocksDepsResolution');

  for (const dependency of dependencies) {
    ngMocksUniverse.touches.add(dependency);
  }

  for (const [dependency, [resolution]] of ngMocksUniverse.getDefaults()) {
    if (resolution === 'mock' && isNgInjectionToken(dependency)) {
      dependencies.add(dependency);
    }
  }

  // Seed the graph from explicit keep/mock inputs and everything they pull in.
  for (const defs of [keepDef, mockDef]) {
    addDefinitionsAndDependencies(dependencies, defs);
  }

  // Replacement dependencies need a dedicated pass because the replacement side
  // contributes the real providers / tokens we actually want to keep.
  for (const dependency of replaceDef) {
    dependencies.add(dependency);
    addDependencies(dependencies, [dependency, defValue.get(dependency)], replacementDependency =>
      keepReplacementDependency(resolutions, replacementDependency),
    );
  }

  // Global replace rules are discovered while traversing dependencies, so we need
  // one more pass to pull replacement dependencies for entries that were not part
  // of the initial explicit replace set.
  // eslint-disable-next-line unicorn/no-useless-spread -- addDependencies expands this set during the pass.
  for (const dependency of [...dependencies]) {
    if (!configDef.has(dependency) && ngMocksUniverse.getResolution(dependency) === 'replace') {
      addDependencies(
        dependencies,
        [dependency, ngMocksUniverse.getBuildDeclaration(dependency)],
        replacementDependency => keepReplacementDependency(resolutions, replacementDependency),
      );
    }
  }

  // Once the dependency graph is complete, assign the final keep/mock/exclude/replace
  // behavior for each discovered dependency and persist it into ngMocksUniverse config.
  // eslint-disable-next-line unicorn/no-useless-spread -- applyResolution can add replacement dependencies to this set.
  for (const dependency of [...dependencies]) {
    if (configDef.has(dependency)) {
      continue;
    }

    applyResolution(
      dependency,
      configDef,
      defValue,
      excludeDef,
      keepDef,
      mockDef,
      replaceDef,
      dependencies,
      resolutions,
    );
  }

  // eslint-disable-next-line unicorn/no-useless-spread -- User config getters can change builder definitions during copying.
  for (const [k, v] of [...configDef]) {
    ngMocksUniverse.config.set(k, {
      ...ngMocksUniverse.getConfigMock().get(k),
      ...v,
      defValue: defValue.get(k),
    });
  }

  initReplaceDef(replaceDef, defValue);
  initExcludeDef(excludeDef);

  // Retain nested mock classes for metadata resolution without adding them to the TestBed root.
  const mocksToInitialize = new Set(mockDef);
  initMockDeclarations(mocksToInitialize, defValue);

  const modules = initModules(keepDef, mocksToInitialize, replaceDef, moduleImports);
  // Module registration removed shared tokens from this set. A node alone
  // cannot satisfy a request for the same root token outside that node.
  for (const token of nodeProviders) {
    if (coreReflectProvidedIn(token) === 'root') {
      ngMocksUniverse.touches.delete(token);
      ngMocksUniverse.config.get('ngMocksDepsSkip').delete(token);
    }
  }
  return modules;
};
