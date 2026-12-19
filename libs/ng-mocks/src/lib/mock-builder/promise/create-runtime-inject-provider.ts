import { Injector, Provider } from '@angular/core';

import { noop } from '../../common/core.helpers';
import { NG_MOCKS_ROOT_PROVIDERS, NG_MOCKS_TOUCHES } from '../../common/core.tokens';
import { isNgDef } from '../../common/func.is-ng-def';
import { isStandalone } from '../../common/func.is-standalone';
import { installRuntimeInject, runRuntimeInject } from '../../common/ng-mocks-runtime-inject';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import { environmentInitializer, RootDependencyPolicies } from './get-root-dependency-policies';

export default (
  keepDef: Set<any>,
  configDef: Map<any, any>,
  providers: any[],
  autoMockRootProviders: boolean,
  policies?: RootDependencyPolicies,
  keptDeclarations: Iterable<unknown> = [],
  mockRoots = false,
  excludeDef: Iterable<unknown> = [],
): Provider | undefined => {
  const keepRoots = keepDef.has(NG_MOCKS_ROOT_PROVIDERS);
  if (!environmentInitializer || (keepRoots && !policies)) {
    return undefined;
  }

  const candidates = [...keptDeclarations];
  const declarations = new Set<any>(mockRoots ? candidates : policies?.declarations.keys());
  const components = candidates.filter(def => isNgDef(def, 'c'));
  const keptDependencies = ngMocksUniverse.config.get('ngMocksDepsSkip');
  const moduleServices = new Set<unknown>(mockRoots ? ngMocksUniverse.config.get('ngMocksModuleServices') : undefined);
  if (mockRoots) {
    // Kept modules and their services can both request roots during construction.
    for (const def of keptDependencies) {
      if (typeof def === 'function' && (def.ɵprov?.factory || isNgDef(def, 'm'))) {
        moduleServices.add(def);
      }
    }
  }

  // Node providers in the general touches set cannot override another declaration's roots.
  // Keep explicit decisions even when Angular supplies the root without a provider entry.
  const decisions =
    policies || mockRoots || ngMocksUniverse.config.get('ngMocksProviderDependencies')?.size
      ? [...keepDef, ...excludeDef]
      : undefined;
  const install = (injector: Injector, touches: Set<any>) =>
    installRuntimeInject(injector, declarations, touches, {
      decisions,
      policies,
      components,
      mockRoots,
      moduleServices,
    });

  // Kept modules preserve their root providers, but one-argument MockBuilder
  // calls auto-mock root dependencies for classic declarations too.
  let autoMockDeclarations = autoMockRootProviders;
  for (const def of keepDef) {
    if (isNgDef(def, 'm')) {
      autoMockDeclarations = false;
      break;
    }
  }
  for (const def of keepDef) {
    const isDeclaration = isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p');
    // A global keep inherits the root policy of the module that imports the declaration.
    const keepModuleRoots = configDef.get(def).__internal && keptDependencies.has(def);
    if (!keepRoots && isDeclaration && !keepModuleRoots && (isStandalone(def) || autoMockDeclarations)) {
      declarations.add(def);
    }
    if (
      !keepRoots &&
      !isDeclaration &&
      (mockRoots || configDef.get(def).shallow === false) &&
      typeof def === 'function' &&
      def.ɵprov?.factory
    ) {
      const provider = ngMocksUniverse.builtProviders.get(def);
      const providerIndex = providers.indexOf(provider);
      if (providerIndex === -1) {
        if (mockRoots && provider === def) {
          moduleServices.add(def);
        }
        continue;
      }

      // A retained class recipe's injectable factory resolves its own dependencies.
      const useFactory = provider === def ? def.ɵfac : provider.useClass ? def.ɵprov.factory : provider.useFactory;
      // Alias and value recipes are resolved directly by Angular.
      if (!useFactory) {
        continue;
      }

      const dependencies = provider === def || provider.useClass ? [] : (provider.deps ?? []);
      providers[providerIndex] = {
        deps: [Injector, NG_MOCKS_TOUCHES, ...dependencies],
        provide: def,
        useFactory: (injector: Injector, touches: Set<any>, ...args: any[]) => {
          install(injector, touches);

          // Inherited constructor factories need the kept child type.
          return runRuntimeInject(injector, () => (provider === def ? useFactory(def) : useFactory(...args)));
        },
      };
    }
  }
  // TestBed can supply the first class or factory after build().
  if (!mockRoots && declarations.size === 0) {
    return undefined;
  }

  return {
    deps: [Injector, NG_MOCKS_TOUCHES],
    multi: true,
    provide: environmentInitializer,
    useFactory: (injector: Injector, touches: Set<any>) => {
      // Angular resolves the whole initializer list before running the first module constructor.
      install(injector, touches);

      return noop;
    },
  };
};
