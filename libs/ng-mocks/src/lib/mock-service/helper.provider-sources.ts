import { Injector } from '@angular/core';

import { readField } from '../common/core.helpers';
import { ModuleEntry } from '../common/func.resolve-module-entry';
import { getOriginalProvider } from '../common/ng-mocks-provider-aliases';
import { getGlobalState } from '../common/ng-mocks-universe';

import collectSources, { ProviderLocation } from './helper.parent-providers';

// Only the generated factory knows which implementation supplied its abstract methods.
export const providerOrigins = getGlobalState('module:providerOrigins', () => new WeakMap<object, ModuleEntry>());

const getEntry = (token: ModuleEntry['token'], provider: object): ModuleEntry => {
  const registration = getOriginalProvider(provider);
  const value = registration?.provider ?? provider;
  if (registration && 'useExisting' in registration) {
    return { token, value, recipe: 'useExisting', useExisting: registration.useExisting };
  }
  if (registration && 'useClass' in registration) {
    return { token, value, recipe: 'useClass', useClass: registration.useClass || token };
  }
  const factory = readField(value, 'useFactory');
  const origin = typeof factory === 'function' && providerOrigins.get(factory);
  return origin || { token, value, recipe: registration?.recipe };
};

// Each link starts at its declaring injector. A parent's dependency cannot
// resolve to an implementation supplied only by the child.
export const createAliasLookup = (view: boolean, injector?: Injector) => {
  let scopes = injector && collectSources(injector, view);
  let owner: ProviderLocation | undefined;
  let index = 0;
  return (token: unknown) => {
    // A public alias can be reached through a private one. Angular starts
    // the next request at that alias with its own view and environment.
    if (owner && injector) {
      scopes = collectSources(injector, view, owner);
      index = 0;
    }
    while (scopes && index < scopes.length) {
      const provider = scopes[index].providers.get(token);
      if (provider) {
        owner = scopes[index].owner;
        return getEntry(token as ModuleEntry['token'], provider);
      }
      index += 1;
    }
    return undefined;
  };
};
