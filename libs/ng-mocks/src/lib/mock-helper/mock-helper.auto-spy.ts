import funcGetGlobal from '../common/func.get-global';
import { getGlobalState } from '../common/ng-mocks-universe';
import { registerMockFunction } from '../mock-service/helper.mock-service';
import { CustomMockFunction } from '../mock-service/types';

type SpyType = 'jasmine' | 'jest' | 'vitest' | 'default' | CustomMockFunction;

// A factory can depend on the runner globals of the entry that registered it.
const factories = getGlobalState<Array<CustomMockFunction | undefined>>('autoSpy', () => []);

const resolveFactory = (type: SpyType): CustomMockFunction | undefined => {
  if (type === 'jasmine') {
    return mockName => jasmine.createSpy(mockName);
  }
  // istanbul ignore if: because it is run with jasmine
  if (type === 'jest') {
    return name => jest.fn().mockName(name);
  }
  // istanbul ignore if: because it is run with jasmine
  if (type === 'vitest') {
    return name => funcGetGlobal().vi.fn().mockName(name);
  }

  return type === 'default' ? undefined : type;
};

export default (type: SpyType | 'reset') => {
  if (type === 'reset') {
    factories.pop();
  } else {
    factories.push(resolveFactory(type));
  }

  registerMockFunction(factories[factories.length - 1]);
};
