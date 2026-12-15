import coreDefineProperty from '../common/core.define-property';

import { getSpyCache } from './spy-cache';
import { CustomMockFunction, MockedFunction } from './types';

const mockFunction: {
  (mockName: string, original?: boolean): MockedFunction;
  customMockFunction?: CustomMockFunction;
} = (mockName: string, original = false): MockedFunction => {
  // Ordinary methods need independent spies, but no getter/setter replay state.
  if (!original) {
    const factory = mockFunction.customMockFunction;
    const func = factory ? Function.prototype.call.call(factory, mockFunction, mockName) : (value: any) => void value;
    coreDefineProperty(func, '__ngMocks', true);
    getSpyCache()?.register(func, factory);

    return func;
  }

  const func = (val: any) => {
    if (setValue) {
      setValue(val);
    }

    return value;
  };

  // magic to make getters / setters working

  let value: any;
  let setValue: any;

  coreDefineProperty(func, '__ngMocks', true);
  coreDefineProperty(func, '__ngMocksSet', (newSetValue: any) => (setValue = newSetValue));
  coreDefineProperty(func, '__ngMocksGet', (newValue: any) => (value = newValue));

  return func;
};

export default (() => mockFunction)();
