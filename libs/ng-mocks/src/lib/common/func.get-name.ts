import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { isNgInjectionToken } from './func.is-ng-injection-token';

const badCharacters = new RegExp('[^0-9a-z]+', 'mgi');

// A class or callback can define its own name accessor or store non-string data.
export const getFunctionName = (value: object): string | undefined => {
  const name: unknown = helperExtractPropertyDescriptor(value, 'name')?.value;
  return typeof name === 'string' ? name : undefined;
};

const funcGetName = (value: any): string => {
  let result: string | undefined;

  if (typeof value === 'function') {
    result = getFunctionName(value) || 'arrowFunction';
  } else if (isNgInjectionToken(value)) {
    result = value['_desc'];
  } else if (typeof value === 'object' && value) {
    let prototype = value;
    while (prototype) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, 'constructor');
      if (descriptor) {
        const constructor: unknown = descriptor.value;
        result = typeof constructor === 'function' ? getFunctionName(constructor) : undefined;
        break;
      }
      prototype = Object.getPrototypeOf(prototype);
    }
  }

  result ||= 'unknown';

  return result.replace(badCharacters, '_');
};

export const getProviderName = (token: unknown): string =>
  typeof token === 'string' ? JSON.stringify(token) : funcGetName(token);

export default funcGetName;
