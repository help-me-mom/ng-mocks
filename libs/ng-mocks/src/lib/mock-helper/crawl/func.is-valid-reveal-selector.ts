export default (value: unknown): boolean =>
  (typeof value === 'string' && value.length > 0) ||
  typeof value === 'function' ||
  (Array.isArray(value) && value.length <= 2 && typeof value[0] === 'string');
