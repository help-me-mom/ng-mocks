import funcGetLastFixture from './func.get-last-fixture';

// A class or a binding with a non-CSS value can only be the selector.
const canScope = (value: unknown): boolean => {
  if (Array.isArray(value)) {
    return value.length === 1 || typeof value[1] === 'string' || typeof value[1] === 'number';
  }

  return typeof value !== 'function';
};

export default (
  args: any[],
  isValidValue: (value: unknown) => boolean,
  defaultNotFoundValue?: any,
): [any, any, any, boolean] => {
  // An explicit scope can itself be undefined. Only an unscoped lookup can fall back to TestBed.
  if (args.length === 3 || (args.length === 2 && canScope(args[0]) && isValidValue(args[1]))) {
    return [args[0], args[1], args.length === 3 ? args[2] : defaultNotFoundValue, true];
  }

  return [funcGetLastFixture(), args[0], args.length === 2 ? args[1] : defaultNotFoundValue, false];
};
