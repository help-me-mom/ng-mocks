import coreDefineProperty from '../common/core.define-property';

import { createMockAccessor } from './helper.mock-accessor';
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

  const func = createMockAccessor();
  coreDefineProperty(func, '__ngMocks', true);

  return func;
};

export default (() => mockFunction)();
