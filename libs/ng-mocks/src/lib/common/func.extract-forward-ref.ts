import { forwardRef } from '@angular/core';

import { getGlobalState } from './ng-mocks-universe';

// Only Angular's registration should update a forwarded mock. Discovery and
// cache comparisons use the same reference as the caller's other providers.
export const providerReferences = getGlobalState('provider:references', () => new WeakMap<object, () => unknown>());

export const isForwardReference = (token: unknown): token is () => unknown =>
  typeof token === 'function' && Object.getOwnPropertyDescriptor(token, '__forward_ref__')?.value === forwardRef;

// A build can see one reference as a bare class, a recipe token and a module dependency.
export const resolveForwardRef = (provide: any, references?: Map<unknown, unknown>): any => {
  if (typeof provide === 'function' && provide.__forward_ref__) {
    provide = providerReferences.get(provide) ?? provide;
    if (references?.has(provide)) {
      return references.get(provide);
    }
    const value = provide();
    references?.set(provide, value);
    return value;
  }

  return provide;
};

export default (provide: any): any => resolveForwardRef(provide);
