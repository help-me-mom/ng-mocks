import funcGetName, { getFunctionName } from '../common/func.get-name';

import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import helperMockService from './helper.mock-service';
import { MockedFunction } from './types';

const getMockName = (instance: object) => {
  const prototype: unknown = helperExtractPropertyDescriptor(instance, 'prototype')?.value;
  return typeof prototype === 'function' ? (getFunctionName(prototype) ?? 'arrowFunction') : funcGetName(instance);
};

const generateMockDef = (def: any, mock: any, accessType?: string): PropertyDescriptor => ({
  ...(accessType === 'get' && def && def.set
    ? {
        set: def.set,
      }
    : {}),

  ...(accessType === 'set' && def && def.get
    ? {
        get: def.get,
      }
    : {}),

  ...(accessType
    ? {}
    : {
        writable: true,
      }),

  [accessType || 'value']: mock,
  configurable: true,
  enumerable: true,
});

export default <T = MockedFunction>(instance: any, name: string | symbol, ...args: Array<string | undefined>): T => {
  const accessType = args[0] === 'get' || args[0] === 'set' ? args[0] : undefined;
  const mockName = accessType || args.length > 1 ? args[1] : args[0];

  const def = Object.getOwnPropertyDescriptor(instance, name);
  if (def && def[accessType || 'value']) {
    return def[accessType || 'value'];
  }

  const detectedMockName = `${mockName ?? getMockName(instance)}.${String(name)}${accessType ?? ''}`;
  const mock: any = helperMockService.mockFunction(detectedMockName, !!accessType);

  const mockDef = generateMockDef(def, mock, accessType);
  if (mockDef.get && mockDef.set && (mockDef.get as any).__ngMocks && (mockDef.set as any).__ngMocks) {
    (mockDef.set as any).__ngMocksSet((val: any) => (mockDef.get as any).__ngMocksGet(val));
  }

  Object.defineProperty(instance, name, mockDef);

  return mock;
};
