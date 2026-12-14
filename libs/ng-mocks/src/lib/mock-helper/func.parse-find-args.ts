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
): [any, any, any] => {
  let el;
  let sel;
  let notFoundValue = defaultNotFoundValue;
  if (args.length === 3) {
    [el, sel, notFoundValue] = args;
  } else if (args.length === 1) {
    el = funcGetLastFixture();
    [sel] = args;
  } else if (canScope(args[0]) && isValidValue(args[1])) {
    [el, sel] = args;
  } else {
    el = funcGetLastFixture();
    [sel, notFoundValue] = args;
  }

  return [el, sel, notFoundValue];
};
