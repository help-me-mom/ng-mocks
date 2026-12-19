import { extractDependency } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { resolveForwardRef } from '../../common/func.extract-forward-ref';
import { getProviderTarget, ModuleEntry } from '../../common/func.resolve-module-entry';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { ProviderRecipes } from '../../mock-module/mark-providers';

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
  const dependencies = new Set<unknown>();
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
    for (const provider of entries) {
      const entry: ModuleEntry | undefined = moduleEntries.get(provider);
      const deps = 'deps' in provider && provider.deps;
      if (Array.isArray(deps)) {
        // Multi providers can combine recipes from a kept module and the test.
        const keep = !mockRoots && moduleProviders && keptRecipes.has(provider);
        extractDependency(deps, keep ? moduleDependencies : dependencies, references);
      } else if ('useClass' in provider) {
        const target = entry ? getProviderTarget(entry, 'useClass') : resolveForwardRef(provider.useClass, references);
        targets.set(target, moduleProviders && supplied.has(provider));
      } else if (mockRoots && 'useExisting' in provider) {
        const target = entry
          ? getProviderTarget(entry, 'useExisting')
          : resolveForwardRef(provider.useExisting, references);
        if (coreReflectProvidedIn(target) === 'root') {
          dependencies.add(target);
        }
      }
    }
    constructors.set(token, targets);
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
