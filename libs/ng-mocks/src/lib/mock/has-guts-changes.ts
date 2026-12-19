import { AnyDeclaration } from '../common/core.types';
import { funcExtractDeps } from '../common/func.extract-deps';
import { isStringOrInjectionToken } from '../common/func.is-ng-injection-token';
import { resolveModuleEntry } from '../common/func.resolve-module-entry';
import { getActiveModule } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';

type Choices = ReadonlyMap<AnyDeclaration<unknown>, string | undefined>;

export const isKeptDependency = (choices: Choices, dependency: AnyDeclaration<unknown>) => {
  const choice = choices.get(dependency) ?? ngMocksUniverse.getResolution(dependency);
  return !choice || choice === 'keep';
};

// Exclusions and bare token mocks can apply to the wrapper itself.
// Only global choices that affect a kept dependency require a new wrapper.
export const hasGutsChanges = (kept: object[], choices: Choices, optional?: ReadonlyMap<unknown, unknown>) => {
  for (const [def, choice] of choices) {
    if (!optional?.has(def) && (choice === 'exclude' || (choice === 'mock' && isStringOrInjectionToken(def)))) {
      return true;
    }
  }
  const dependencies = new Set<AnyDeclaration<unknown>>();
  const visited = new Set<AnyDeclaration<unknown>>();
  const shouldTraverse = (dependency: AnyDeclaration<unknown>) => isKeptDependency(choices, dependency);
  for (const source of kept) {
    const { token } = resolveModuleEntry(source);
    funcExtractDeps(token, dependencies, 'module', visited, shouldTraverse, {
      providerTokens: dependencies,
      resolveModule: getActiveModule,
    });
  }
  for (const dependency of dependencies) {
    if (!shouldTraverse(dependency)) {
      return true;
    }
  }
  return false;
};
