import { extractDependency } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { AnyDeclaration } from '../../common/core.types';
import { resolveForwardRef } from '../../common/func.extract-forward-ref';
import { getProviderTarget, ModuleEntry } from '../../common/func.resolve-module-entry';
import { getProviderRecipeKey, readProviderTarget } from '../../common/func.resolve-provider';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { ProviderRecipes } from '../../mock-module/mark-providers';

import { includeDependency } from './extract-dep';
import handleProvidedInDependency from './handle-provided-in-dependency';
import skipRootProviderDependency from './skip-root-provider-dependency';

interface Registrations {
  recipes: ProviderRecipes;
  kept: Set<object>;
  supplied: Set<object>;
}

export default (mockRoots: boolean) => {
  const { forwardRefs: references, moduleEntries } = ngMocksUniverse.config.get('mockNgDefResolver');
  const { recipes, kept: keptRecipes, supplied }: Registrations = ngMocksUniverse.config.get('ngMocksProviderRecipes');
  const nodes: ProviderRecipes = ngMocksUniverse.config.get('ngMocksNodeRecipes');
  const kept: Set<unknown> = ngMocksUniverse.config.get('ngMocksDepsSkip');
  const moduleDependencies = new Set<unknown>();
  const dependencies = new Set<AnyDeclaration<unknown>>();
  const constructors = new Map<unknown, Map<unknown, boolean>>();
  // A node token is discovered through its owner's recipe. Do not construct it again as a module class.
  for (const token of ngMocksUniverse.config.get('ngMocksNodeProviders')) {
    if (ngMocksUniverse.touches.has(token)) {
      constructors.set(token, new Map());
    }
  }
  for (const [token, entries] of [...recipes, ...nodes]) {
    const moduleProviders = recipes.get(token) === entries;
    const targets = constructors.get(token) ?? new Map<unknown, boolean>();
    for (let index = 0; index < entries.length; index += 1) {
      const registration = entries[index];
      const { provider, fallback } = registration;
      const entry: ModuleEntry | undefined = moduleEntries.get(provider);
      const key = getProviderRecipeKey(provider, fallback ? 'constructor' : undefined, entry ?? registration);
      if (key === 'useValue') {
        continue;
      }
      const deps = key !== 'useExisting' && 'deps' in provider && provider.deps;
      if (Array.isArray(deps)) {
        // Multi providers can combine recipes from a kept module and the test.
        const keep = !mockRoots && moduleProviders && keptRecipes.has(registration);
        extractDependency(deps, keep ? moduleDependencies : dependencies, references, includeDependency);
      } else if (key === 'useClass' || (!key && fallback)) {
        const target =
          key &&
          (entry
            ? getProviderTarget(entry, key)
            : resolveForwardRef(readProviderTarget(provider, key, registration), references));
        targets.set(target || fallback, moduleProviders && supplied.has(registration));
      } else if (mockRoots && key === 'useExisting') {
        const target = entry
          ? getProviderTarget(entry, key)
          : resolveForwardRef(readProviderTarget(provider, 'useExisting', registration), references);
        if (coreReflectProvidedIn(target) === 'root') {
          dependencies.add(target);
        }
      }
    }
    constructors.set(token, targets);
  }

  // Explicit deps use the same module scope as reflected constructor parameters.
  for (const dependency of dependencies) {
    handleProvidedInDependency(dependency);
  }

  // A factory can request the service under test. Respect its own dependency policy.
  for (const dependency of moduleDependencies) {
    if (!skipRootProviderDependency(dependency)) {
      kept.add(dependency);
    }
  }

  // We need buckets here to process first all depsSkip, then deps and only after that all other defs.
  const buckets = [[...kept], [...dependencies], [...ngMocksUniverse.touches]];

  return { buckets, constructors };
};
