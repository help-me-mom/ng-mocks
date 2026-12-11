import { InjectionToken } from '@angular/core';

import CoreDefStack from '../../common/core.def-stack';
import { getInjectableDefinition } from '../../common/core.reflect.provided-in';
import { NG_MOCKS_ROOT_PROVIDERS } from '../../common/core.tokens';
import { isNgInjectionToken } from '../../common/func.is-ng-injection-token';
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
  if (parameters.size > 0) {
    for (const parameter of parameters) {
      const definition = policies && getInjectableDefinition(parameter);
      if (policies && definition?.providedIn === 'root' && !ngMocksUniverse.getResolution(parameter)) {
        // Another declaration can require an automatic mock of this same token.
        // Angular owns the alternate real instance, including its factory and teardown.
        const token = new InjectionToken<unknown>('ng-mocks real root dependency');
        policies.realTokens.set(parameter, token);
        ngModule.providers.push({ provide: token, useFactory: definition.factory });
      }
      const mock = helperResolveProvider(parameter, resolutions);
      if (mock) {
        ngModule.providers.push(mock);
      } else if (isNgInjectionToken(parameter)) {
        const multi =
          ngMocksUniverse.config.has('ngMocksMulti') && ngMocksUniverse.config.get('ngMocksMulti').has(parameter);
        ngModule.providers.push(helperUseFactory(parameter, () => (multi ? [] : undefined)));
      }
    }
  }
};
