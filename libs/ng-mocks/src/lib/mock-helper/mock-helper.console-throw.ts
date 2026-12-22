import coreDefineProperty from '../common/core.define-property';

import mockHelperConsole from './mock-helper.console';

/* eslint-disable unicorn/no-uncalled-method -- Compare native methods without invoking custom conversions. */
const usesArrayJoin = (value: unknown): value is unknown[] =>
  Array.isArray(value) &&
  !(typeof Symbol !== 'undefined' && Symbol.toPrimitive in value) &&
  value.toString === Array.prototype.toString &&
  value.join === Array.prototype.join;
/* eslint-enable unicorn/no-uncalled-method */

// Use the usual array separators, but convert symbols explicitly and leave callers' arrays intact.
const format = (values: unknown[], separator: string, active = new Set<unknown>()): string => {
  const parts: string[] = [];
  active.add(values);
  // Array.join reads indices up to the initial length, even for custom iterators.
  const length = values.length;
  for (let index = 0; index < length; index += 1) {
    const value = values[index];
    try {
      if (usesArrayJoin(value)) {
        parts.push(active.has(value) ? '' : format(value, ',', active));
      } else {
        parts.push(String(value ?? ''));
      }
    } catch {
      // A dictionary without a prototype has no string conversion.
      parts.push('[object Object]');
    }
  }
  active.delete(values);
  return parts.join(separator);
};

const factory =
  (propName: string) =>
  (...args: unknown[]) => {
    const error = new Error(format(args, ' '));
    coreDefineProperty(error, 'ngMocksConsoleCatch', propName);
    throw error;
  };

// Thanks Ivy, it does not throw an error, and we have to use injector.
export default mockHelperConsole(['warn', 'error'], factory);
