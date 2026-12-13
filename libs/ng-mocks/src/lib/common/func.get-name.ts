import { isNgInjectionToken } from './func.is-ng-injection-token';

const badCharacters = new RegExp('[^0-9a-z]+', 'mgi');

export default (value: any): string => {
  let result: string | undefined;

  if (typeof value === 'function' && value.name) {
    result = value.name;
  } else if (typeof value === 'function') {
    result = 'arrowFunction';
  } else if (isNgInjectionToken(value)) {
    result = value['_desc'];
  } else if (typeof value === 'object' && value) {
    let prototype = value;
    while (prototype) {
      const descriptor = Object.getOwnPropertyDescriptor(prototype, 'constructor');
      if (descriptor) {
        const constructor: unknown = descriptor.value;
        result = typeof constructor === 'function' ? constructor.name : undefined;
        break;
      }
      prototype = Object.getPrototypeOf(prototype);
    }
  }

  result ||= 'unknown';

  return result.replace(badCharacters, '_');
};
