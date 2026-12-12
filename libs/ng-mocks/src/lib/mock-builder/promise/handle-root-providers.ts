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
  const realTokens = policies?.realTokens;
  for (const parameter of parameters) {
    const definition = realTokens && getInjectableDefinition(parameter);
    if (realTokens && definition?.providedIn === 'root' && !ngMocksUniverse.getResolution(parameter)) {
      // Another declaration can require an automatic mock of this same token.
      // Angular owns the alternate real instance, including its factory and teardown.
      const token = new InjectionToken<unknown>('ng-mocks real root dependency');
      realTokens.set(parameter, token);
      ngModule.providers.push({ provide: token, useFactory: definition.factory });
    }
    const mock = helperResolveProvider(parameter, resolutions);
    if (mock) {
      ngModule.providers.push(mock);
    } else if (isNgInjectionToken(parameter)) {
      const multi = ngMocksUniverse.config.get('ngMocksMulti').has(parameter);
      ngModule.providers.push(helperUseFactory(parameter, () => (multi ? [] : undefined)));
      // Runtime injection must reuse this provider, including its defaultMock customizations.
      ngMocksUniverse.touches.add(parameter);
    }
  }
};
