import coreDefineProperty from '../common/core.define-property';
import { getGlobalState } from '../common/ng-mocks-universe';

import { createMockAccessor } from './helper.mock-accessor';
import { observeStubPlan } from './helper.spy-changed';
import { rememberSpyMethods } from './helper.spy-settings';
import { getSpyCache } from './spy-cache';
import { CustomMockFunction, MockedFunction } from './types';

// A custom factory can extend a runner spy and close over the full method name.
const factories = getGlobalState('mock:spyFactories', () => new WeakMap<object, CustomMockFunction>());
export const getGeneratedSpyFactory = (original: object) => factories.get(original);

const createSpy = (name: string, factory?: CustomMockFunction): MockedFunction => {
  const active = mockFunction.customMockFunction;
  const func = factory ? Function.prototype.call.call(factory, mockFunction, name) : (value: unknown) => void value;
  // A custom factory can return a frozen function. The factory map also tracks its identity.
  if (!factory || Object.isExtensible(func)) {
    coreDefineProperty(func, '__ngMocks', true);
  }
  // A one-shot factory can restore the old factory. Calling it again changes unrelated mocks.
  factories.set(func, active === mockFunction.customMockFunction ? () => createSpy(name, factory) : () => func);
  // A caller can configure matches or queue a Vitest return before supplying a MockService method.
  if (
    'withArgs' in func ||
    'whenCalledWith' in func ||
    ('_isMockFunction' in func && !Object.getOwnPropertyDescriptor(func, 'mock')?.set)
  ) {
    observeStubPlan(func, factory);
  } else if (factory && !('_isMockFunction' in func)) {
    rememberSpyMethods(func);
  }
  getSpyCache()?.register(func, factory);

  return func;
};

const mockFunction: {
  (mockName: string, original?: boolean): MockedFunction;
  customMockFunction?: CustomMockFunction;
} = (mockName: string, original = false): MockedFunction => {
  // Ordinary methods need independent spies, but no getter/setter replay state.
  if (!original) {
    return createSpy(mockName, mockFunction.customMockFunction);
  }

  const func = createMockAccessor();
  coreDefineProperty(func, '__ngMocks', true);

  return func;
};

export default (() => mockFunction)();
