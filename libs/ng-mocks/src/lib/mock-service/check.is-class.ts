import checkIsFunc from './check.is-func';

export default (value: unknown): boolean => {
  if (checkIsFunc(value) || typeof value !== 'function') {
    return false;
  }

  // A bound callback can carry Angular metadata without a class prototype.
  const prototype: unknown = Object.getOwnPropertyDescriptor(value, 'prototype')?.value;
  return !!prototype && typeof prototype === 'object';
};
