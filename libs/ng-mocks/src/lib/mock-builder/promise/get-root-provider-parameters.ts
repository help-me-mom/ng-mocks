import coreReflectParametersResolve from '../../common/core.reflect.parameters-resolve';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { NG_MOCKS_ROOT_PROVIDERS } from '../../common/core.tokens';
import { isNgDef } from '../../common/func.is-ng-def';
import ngMocksUniverse from '../../common/ng-mocks-universe';

import addDefToRootProviderParameters from './add-def-to-root-provider-parameters';
import checkRootProviderDependency from './check-root-provider-dependency';
import extractDep from './extract-dep';
import { RootDependencyPolicies } from './get-root-dependency-policies';
import getRootProvidersData from './get-root-providers-data';
import handleProvidedInDependency from './handle-provided-in-dependency';
import skipRootProviderDependency from './skip-root-provider-dependency';
import { BuilderData } from './types';

const getParameters = (def: unknown, targets?: Map<unknown, boolean>) => {
  // A scoped keep applies only to the declaration's direct requests.
  const own =
    !targets ||
    (ngMocksUniverse.config.get('ngMocksVisitedDeclarations').has(def) &&
      (isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p')));
  const result = [];
  if (own) {
    for (const decorators of coreReflectParametersResolve(def)) {
      result.push({ decorators, direct: true, supplied: false });
    }
  }
  for (const [target, supplied] of targets ?? []) {
    for (const decorators of coreReflectParametersResolve(target)) {
      result.push({ decorators, direct: false, supplied });
    }
  }
  return result;
};

export default (mockDef: BuilderData['mockDef'], policies?: RootDependencyPolicies): Set<any> => {
  const parameters = new Set();
  const { buckets, constructors } = getRootProvidersData(mockDef.has(NG_MOCKS_ROOT_PROVIDERS));

  for (const bucket of buckets) {
    // A dependency still needs processing in each bucket that reaches it, in priority order.
    const touched = new Set(bucket);
    // Discovered parameters are registered by the owner that requests them. A scoped keep still traverses them.
    const rootCount = bucket.length;
    for (let index = 0; index < bucket.length; index += 1) {
      const def = bucket[index];
      if (index < rootCount) {
        addDefToRootProviderParameters(parameters, mockDef, def);
      }

      for (const { decorators, direct, supplied } of getParameters(def, constructors.get(def))) {
        const provide: any = extractDep(decorators);
        handleProvidedInDependency(provide);
        if (skipRootProviderDependency(provide)) {
          continue;
        }
        checkRootProviderDependency(provide, bucket, touched);
        // The direct root stays real for this owner. Its own constructor dependencies follow the test-wide policy.
        if (
          direct &&
          policies?.declarations.get(def) === 'keep' &&
          coreReflectProvidedIn(provide) === 'root' &&
          !ngMocksUniverse.getResolution(provide)
        ) {
          continue;
        }
        if (
          supplied ||
          mockDef.has(NG_MOCKS_ROOT_PROVIDERS) ||
          !ngMocksUniverse.config.get('ngMocksDepsSkip').has(def)
        ) {
          parameters.add(provide);
        } else {
          ngMocksUniverse.config.get('ngMocksDepsSkip').add(provide);
        }
      }
    }
  }

  return parameters;
};
