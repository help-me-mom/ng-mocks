import funcGetName from '../common/func.get-name';

import checkIsObjectPrototype from './check.is-object-prototype';

const sanitizerMethods = [
  'sanitize',
  'bypassSecurityTrustHtml',
  'bypassSecurityTrustStyle',
  'bypassSecurityTrustScript',
  'bypassSecurityTrustUrl',
  'bypassSecurityTrustResourceUrl',
];

const getOwnKeys = (prototype: object): Array<string | symbol> => {
  const result = [...Object.getOwnPropertyNames(prototype), ...Object.getOwnPropertySymbols(prototype)];
  const name = funcGetName(prototype);
  if (name === 'DomSanitizer' || name === 'Sanitizer') {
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
    for (const method of getOwnKeys(prototype)) {
      if (method === 'constructor' || seen.has(method)) {
        continue;
      }

      seen.add(method);
      const descriptor = Object.getOwnPropertyDescriptor(prototype, method);
      const isGetterSetter = descriptor && (descriptor.get || descriptor.set);
      if (isGetterSetter) {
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
