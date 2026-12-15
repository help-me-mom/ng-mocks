import { Sanitizer } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';

import checkIsObjectPrototype, { getConstructorPrototype } from './check.is-object-prototype';

const sanitizerMethods = [
  'sanitize',
  'bypassSecurityTrustHtml',
  'bypassSecurityTrustStyle',
  'bypassSecurityTrustScript',
  'bypassSecurityTrustUrl',
  'bypassSecurityTrustResourceUrl',
];

// Abstract sanitizer methods have no runtime descriptors in some Angular builds.
export const getPrototypeKeys = (prototype: object): Array<string | symbol> => {
  const result = [...Object.getOwnPropertyNames(prototype), ...Object.getOwnPropertySymbols(prototype)];
  if (prototype === DomSanitizer.prototype || prototype === Sanitizer.prototype) {
    result.push(...sanitizerMethods);
  }

  return result;
};

// Callers that need accessors too can collect both in the same prototype walk.
export default <T>(service: T, properties?: Array<string | symbol>): Array<string | symbol> => {
  const result: Array<string | symbol> = [];
  const seen = new Set<string | symbol>();
  const accessors = properties ? new Set(properties) : undefined;

  let prototype = service;
  while (prototype && !checkIsObjectPrototype(prototype)) {
    for (const method of getPrototypeKeys(prototype)) {
      if (seen.has(method)) {
        continue;
      }

      seen.add(method);
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      if (descriptor && method === 'constructor' && getConstructorPrototype(descriptor.value) === prototype) {
        continue;
      }
      if (descriptor && !('value' in descriptor)) {
        if (properties && accessors && !accessors.has(method)) {
          accessors.add(method);
          properties.push(method);
        }
        continue;
      }
      result.push(method);
    }
    prototype = Object.getPrototypeOf(prototype);
  }

  return result;
};
