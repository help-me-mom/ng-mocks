import { Injector, TemplateRef, ViewContainerRef } from '@angular/core';

import { MockConfig } from './mock';
import { getGlobalState } from './ng-mocks-universe';

// Callable overrides retain Function.prototype. Use the original mock for class identity.
export const callableMocks = getGlobalState('mock:callables', () => new WeakMap<object, object>());

export default <T>(
  value: T,
): value is T &
  MockConfig & {
    __ngMocksInjector?: Injector;
    __template?: TemplateRef<any>;
    __vcr?: ViewContainerRef;
  } => {
  return !!value && typeof value === 'object' && Object.getOwnPropertyDescriptor(value, '__ngMocks')?.value === true;
};
