type Fields = Record<string, unknown>;
export type CompareField = (previous: Fields, current: Fields, key: string) => boolean;

export const isObject = (value: unknown): value is Fields => !!value && typeof value === 'object';

const equalValue: CompareField = (previous, current, key) => Object.is(previous[key], current[key]);

export default (previous: unknown, current: unknown, compare = equalValue): boolean => {
  if (Object.is(previous, current)) {
    return true;
  }
  // A component can have a disabled template block named "variables".
  if (!isObject(previous) || !isObject(current)) {
    return false;
  }

  const keys = Object.keys(previous);
  if (keys.length !== Object.keys(current).length) {
    return false;
  }
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(current, key) || !compare(previous, current, key)) {
      return false;
    }
  }
  return true;
};
