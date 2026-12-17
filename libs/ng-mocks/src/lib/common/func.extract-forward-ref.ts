import { forwardRef } from '@angular/core';

export const isForwardReference = (token: unknown): token is () => unknown =>
  typeof token === 'function' && Object.getOwnPropertyDescriptor(token, '__forward_ref__')?.value === forwardRef;

// A build can see one reference as a bare class, a recipe token and a module dependency.
export const resolveForwardRef = (provide: any, references?: Map<unknown, unknown>): any => {
  if (typeof provide === 'function' && provide.__forward_ref__) {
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
