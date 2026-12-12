import funcGetName from '../common/func.get-name';

import helperMockService from './helper.mock-service';
import { MockedFunction } from './types';

// istanbul ignore next
const createName = (name: string | symbol, mockName?: string, instance?: any, accessType = '') =>
  `${mockName ?? (typeof instance.prototype === 'function' ? instance.prototype.name : funcGetName(instance))}.${String(name)}${accessType}`;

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

  const detectedMockName = createName(name, mockName, instance, accessType);
  const mock: any = helperMockService.mockFunction(detectedMockName, !!accessType);

  const mockDef = generateMockDef(def, mock, accessType);
  if (mockDef.get && mockDef.set && (mockDef.get as any).__ngMocks && (mockDef.set as any).__ngMocks) {
    (mockDef.set as any).__ngMocksSet((val: any) => (mockDef.get as any).__ngMocksGet(val));
  }

  Object.defineProperty(instance, name, mockDef);

  return mock;
};
