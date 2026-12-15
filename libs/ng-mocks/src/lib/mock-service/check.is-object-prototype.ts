import getFunctionSource from '../common/func.get-function-source';

// Application fields and accessors can also be named constructor.
export const getConstructorPrototype = (value: unknown) =>
  typeof value === 'function' ? Object.getOwnPropertyDescriptor(value, 'prototype')?.value : undefined;

export default (prototype: object): boolean => {
  if (prototype === Object.prototype) {
    return true;
  }
  if (Object.getPrototypeOf(prototype) !== null) {
    return false;
  }

  const constructor = Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value;

  // Native Object.prototype can belong to another realm; user terminal prototypes still need inspection.
  return (
    getConstructorPrototype(constructor) === prototype && getFunctionSource(constructor) === getFunctionSource(Object)
  );
};
