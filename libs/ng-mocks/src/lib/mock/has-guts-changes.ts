import { isEnvironmentProviders } from '../common/core.helpers';
import { AnyDeclaration } from '../common/core.types';
import { funcExtractDeps } from '../common/func.extract-deps';
import { isForwardReference } from '../common/func.extract-forward-ref';
import { isStringOrInjectionToken } from '../common/func.is-ng-injection-token';
import { resolveModuleEntry } from '../common/func.resolve-module-entry';
import { noData, readData } from '../common/func.resolve-provider';
import { getActiveModule } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse, { getDefaultResolution } from '../common/ng-mocks-universe';
import { withActiveDeclaration } from '../mock-builder/promise/with-active-declaration';

type Choices = ReadonlyMap<AnyDeclaration<unknown>, string | undefined>;

export const isKeptDependency = (choices: Choices, dependency: AnyDeclaration<unknown>) => {
  const choice = choices.get(dependency) ?? ngMocksUniverse.getResolution(dependency);
  return !choice || choice === 'keep';
};

// Exclusions and bare token mocks can apply to the wrapper itself.
const hasExplicitGutsChanges = (choices: Choices, optional?: ReadonlyMap<unknown, unknown>) => {
  for (const [def, choice] of choices) {
    if (!optional?.has(def) && (choice === 'exclude' || (choice === 'mock' && isStringOrInjectionToken(def)))) {
      return true;
    }
  }
  return false;
};

// A copied array needs to carry the request if a dynamic dependency could
// change. Leave getters, wrappers and forward references for TestBed.
const dynamicList = (list: unknown[], referencesOnly: boolean): boolean => {
  for (let index = 0; index < list.length; index += 1) {
    const entry = readData(list, index);
    const group = isEnvironmentProviders(entry) ? readData(entry, 'ɵproviders') : entry;
    if (Array.isArray(group)) {
      if (dynamicList(group, referencesOnly)) {
        return true;
      }
      continue;
    }
    const token = entry && typeof entry === 'object' ? readData(entry, 'provide') : entry;
    if ((!referencesOnly && token === noData) || isForwardReference(token)) {
      return true;
    }
  }
  return false;
};

// Only global choices that affect a kept dependency require a new wrapper.
export const hasGutsChanges = (
  kept: object[],
  choices: Choices,
  optional?: ReadonlyMap<unknown, unknown>,
  pending?: Set<AnyDeclaration<unknown>>,
  referencesOnly = false,
) => {
  if (!pending && hasExplicitGutsChanges(choices, optional)) {
    return true;
  }
  const dependencies = new Set<AnyDeclaration<unknown>>();
  const visited = pending ?? new Set<AnyDeclaration<unknown>>();
  let deferred = false;
  const deferList = (list: unknown[], providers: boolean) => {
    deferred ||= dynamicList(list, referencesOnly);
    return deferred || (referencesOnly && providers);
  };
  const shouldTraverse = (dependency: AnyDeclaration<unknown>) => isKeptDependency(choices, dependency);
  for (const source of kept) {
    const { token } = resolveModuleEntry(source);
    funcExtractDeps(token, dependencies, 'module', visited, shouldTraverse, {
      providerTokens: dependencies,
      deferList: pending || optional ? deferList : undefined,
      resolveDeclaration: withActiveDeclaration,
      resolveModule: getActiveModule,
    });
    if (deferred) {
      return true;
    }
  }
  if (referencesOnly) {
    return false;
  }
  for (const dependency of dependencies) {
    // A caller can add a mock to copied imports. Its rebuild must still
    // honor a local keep that supersedes a global mock or exclusion.
    const global = pending && getDefaultResolution(dependency)[0];
    if (!shouldTraverse(dependency) || (global && global !== 'keep')) {
      return true;
    }
  }
  return false;
};
