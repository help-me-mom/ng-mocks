import { extractDependency } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { resolveForwardRef } from '../../common/func.extract-forward-ref';
import { getProviderTarget, ModuleEntry } from '../../common/func.resolve-module-entry';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { ProviderRecipes } from '../../mock-module/mark-providers';

export default (mockRoots: boolean) => {
  const { forwardRefs: references, moduleEntries } = ngMocksUniverse.config.get('mockNgDefResolver');
  const recipes: ProviderRecipes = ngMocksUniverse.config.get('ngMocksProviderRecipes');
  const nodes: ProviderRecipes = ngMocksUniverse.config.get('ngMocksNodeRecipes');
  const dependencies = new Set<unknown>();
  const constructors = new Map<unknown, Set<unknown>>();
  // A node token is discovered through its owner's recipe. Do not construct it again as a module class.
  for (const token of ngMocksUniverse.config.get('ngMocksNodeProviders')) {
    if (ngMocksUniverse.touches.has(token)) {
      constructors.set(token, new Set());
    }
  }
  for (const [token, entries] of [...recipes, ...nodes]) {
    const targets = constructors.get(token) ?? new Set<unknown>();
    for (const provider of entries) {
      const entry: ModuleEntry | undefined = moduleEntries.get(provider);
      const deps = 'deps' in provider && provider.deps;
      if (Array.isArray(deps)) {
        extractDependency(deps, dependencies, references);
      } else if ('useClass' in provider) {
        targets.add(entry ? getProviderTarget(entry, 'useClass') : resolveForwardRef(provider.useClass, references));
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

  // We need buckets here to process first all depsSkip, then deps and only after that all other defs.
  const buckets = [[...ngMocksUniverse.config.get('ngMocksDepsSkip')], [...dependencies], [...ngMocksUniverse.touches]];

  return { buckets, constructors };
};
