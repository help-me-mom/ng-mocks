import coreDefineProperty from '../common/core.define-property';

import { createMockAccessor } from './helper.mock-accessor';
import { observeStubPlan, rememberSpyMethods } from './helper.spy-changed';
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
    // A caller can configure matches directly on a MockService method.
    if ('withArgs' in func || 'whenCalledWith' in func) {
      observeStubPlan(func);
    } else if (factory && !('_isMockFunction' in func)) {
      rememberSpyMethods(func);
    }
    getSpyCache()?.register(func, factory);

    return func;
  }

  const func = createMockAccessor();
  coreDefineProperty(func, '__ngMocks', true);

  return func;
};

export default (() => mockFunction)();
