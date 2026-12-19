import CoreDefStack from '../../common/core.def-stack';
import { NG_MOCKS_ROOT_PROVIDERS } from '../../common/core.tokens';
import { isNgInjectionToken } from '../../common/func.is-ng-injection-token';
import { automaticRoots } from '../../common/ng-mocks-runtime-inject';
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
): void => {
  // Adding missed providers.
  const parameters = keepDef.has(NG_MOCKS_ROOT_PROVIDERS) ? new Set() : getRootProviderParameters(mockDef, policies);
  for (const parameter of parameters) {
    let mock = helperResolveProvider(parameter, resolutions);
    if (!mock && isNgInjectionToken(parameter)) {
      const multi = ngMocksUniverse.config.get('ngMocksMulti').has(parameter);
      mock = helperUseFactory(parameter, () => (multi ? [] : undefined));
      // Runtime injection must reuse this provider, including its defaultMock customizations.
      ngMocksUniverse.touches.add(parameter);
    }
    if (mock) {
      if (!ngMocksUniverse.getResolution(parameter)) {
        automaticRoots.set(mock, true);
      }
      ngModule.providers.push(mock);
    }
  }
};
