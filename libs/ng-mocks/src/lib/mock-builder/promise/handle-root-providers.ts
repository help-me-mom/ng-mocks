import CoreDefStack from '../../common/core.def-stack';
import { NG_MOCKS_ROOT_PROVIDERS } from '../../common/core.tokens';
import { isNgInjectionToken } from '../../common/func.is-ng-injection-token';
import { automaticRoots, createMultiFallback } from '../../common/ng-mocks-test-bed-providers';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import helperResolveProvider from '../../mock-service/helper.resolve-provider';
import helperUseFactory from '../../mock-service/helper.use-factory';

import { RootDependencyPolicies } from './get-root-dependency-policies';
import getRootProviderParameters from './get-root-provider-parameters';
import { BuilderData, NgMeta } from './types';

// Mocking root providers.
export default (
  ngModule: NgMeta,
  { keepDef, mockDef }: BuilderData,
  resolutions: CoreDefStack<any, any>,
  policies?: RootDependencyPolicies,
): Set<object> | undefined => {
  // Keeping root dependencies does not restore recipes dropped by a mocked module.
  const keepRoots = keepDef.has(NG_MOCKS_ROOT_PROVIDERS);
  const omittedMulti: ReadonlySet<unknown> = ngMocksUniverse.config.get('ngMocksMulti');
  if (keepRoots && omittedMulti.size === 0) {
    return undefined;
  }
  let fallbacks: Set<object> | undefined;
  for (const parameter of getRootProviderParameters(mockDef, policies)) {
    const multi = omittedMulti.has(parameter);
    if (keepRoots && !multi) {
      continue;
    }
    let mock = helperResolveProvider(parameter, resolutions);
    if (!mock && (multi || isNgInjectionToken(parameter))) {
      mock = multi ? createMultiFallback(parameter) : helperUseFactory(parameter, () => undefined);
      // Only the generated empty array can be displaced by a later multi registration.
      if (multi) {
        fallbacks ??= new Set();
        fallbacks.add(mock);
      }
      // Runtime injection must reuse this provider, including its defaultMock customizations.
      ngMocksUniverse.touches.add(parameter);
    }
    if (mock) {
      if (!multi && !ngMocksUniverse.getResolution(parameter)) {
        automaticRoots.set(mock, 'root');
      }
      ngModule.providers.push(mock);
    }
  }
  return fallbacks;
};
