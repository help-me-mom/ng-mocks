import { Injector, Provider } from '@angular/core';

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
  excludeDef: Set<any>,
  policies?: RootDependencyPolicies,
  keptDeclarations: Iterable<unknown> = [],
  mockRoots = false,
): Provider | undefined => {
  const keepRoots = keepDef.has(NG_MOCKS_ROOT_PROVIDERS);
  if (!environmentInitializer || (keepRoots && !policies)) {
    return undefined;
  }

  // Builder resolutions are restored before runtime injection. Kept root
  // fallbacks and exclusions may have no provider or shared touches entry.
  // eslint-disable-next-line unicorn/prefer-set-methods -- Set.union is unavailable on supported legacy runtimes.
  const preserved = new Set([...keepDef, ...excludeDef]);
  const candidates = [...keptDeclarations];
  const declarations = new Set<any>(mockRoots ? candidates : policies?.declarations.keys());
  const components = candidates.filter(def => isNgDef(def, 'c'));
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
    if (!keepRoots && (isStandalone(def) || autoMockDeclarations) && isDeclaration) {
      declarations.add(def);
    }
    if (
      !keepRoots &&
      !isDeclaration &&
      configDef.get(def).shallow === false &&
      typeof def === 'function' &&
      def.ɵprov?.factory
    ) {
      const provider = ngMocksUniverse.builtProviders.get(def);
      const providerIndex = providers.indexOf(provider);
      if (providerIndex === -1) {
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
          // eslint-disable-next-line unicorn/prefer-set-methods -- Set.union is unavailable on supported legacy runtimes.
          installRuntimeInject(injector, declarations, new Set([...touches, ...preserved]), policies, components);

          // Inherited constructor factories need the kept child type.
          return runRuntimeInject(injector, () => (provider === def ? useFactory(def) : useFactory(...args)));
        },
      };
    }
  }
  if (declarations.size === 0) {
    return undefined;
  }

  return {
    deps: [Injector, NG_MOCKS_TOUCHES],
    multi: true,
    provide: environmentInitializer,
    useFactory: (injector: Injector, touches: Set<any>) => () =>
      // eslint-disable-next-line unicorn/prefer-set-methods -- Set.union is unavailable on supported legacy runtimes.
      installRuntimeInject(injector, declarations, new Set([...touches, ...preserved]), policies, components),
  };
};
