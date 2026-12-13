import { AnyDeclaration } from '../common/core.types';
import ngMocksUniverse from '../common/ng-mocks-universe';

type Choices = Map<AnyDeclaration<unknown>, string | undefined>;

export const getGutsChoices = (target: unknown): Choices | undefined =>
  ngMocksUniverse.config.get('ngMocksGutsCache')?.get(target);

export const rememberGutsChoices = (target: object, choices: Choices): void => {
  const { config } = ngMocksUniverse;
  const cache = config.get('ngMocksGutsCache') ?? new WeakMap();
  cache.set(target, choices);
  config.set('ngMocksGutsCache', cache);
};

const includeChoices = (parent: Choices, choices: Choices): void => {
  for (const [def, choice] of choices) {
    parent.set(def, choice);
  }
};

// A sibling can reuse a previous selection without resolving its dependencies again.
export const reuseGutsSelection = <T>(source: unknown, result: T): T => {
  const { config } = ngMocksUniverse;
  const parent: Choices | undefined = config.get('ngMocksGutsDependencies');
  if (parent) {
    ngMocksUniverse.getResolution(source);
    const choices = getGutsChoices(result);
    if (choices) {
      includeChoices(parent, choices);
    }
  }
  return result;
};

// Keep generated classes available to getMockedNgDefOf until a request changes
// the decisions that affected their dependencies.
export default <T extends object | undefined>(source: unknown, resolve: () => T): T => {
  const { config, cacheDeclarations } = ngMocksUniverse;
  // MockBuilder already isolates its declaration cache for the duration of a build.
  if (config.has('ngMocksRequestedProviders')) {
    return resolve();
  }

  const cached = getGutsChoices(cacheDeclarations.get(source));
  // Capture actual lookups so aliases and wrapper recipes never need a second forwardRef call.
  const current: Choices = new Map();
  const parent: Choices | undefined = config.get('ngMocksGutsDependencies');
  config.set('ngMocksGutsDependencies', current);
  try {
    if (cached) {
      for (const [def, choice] of cached) {
        if (choice !== ngMocksUniverse.getResolution(def)) {
          cacheDeclarations.delete(source);
          current.clear();
          break;
        }
      }
    }
    const result = resolve();
    if (result && current.size > 0) {
      rememberGutsChoices(result, current);
    }

    return result;
  } finally {
    if (parent) {
      includeChoices(parent, current);
      config.set('ngMocksGutsDependencies', parent);
    } else {
      config.delete('ngMocksGutsDependencies');
    }
  }
};
