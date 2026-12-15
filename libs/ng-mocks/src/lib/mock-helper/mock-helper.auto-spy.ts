import funcGetGlobal from '../common/func.get-global';
import { getGlobalState } from '../common/ng-mocks-universe';
import { registerMockFunction } from '../mock-service/helper.mock-service';
import { CustomMockFunction } from '../mock-service/types';

type SpyType = 'jasmine' | 'jest' | 'vitest' | 'default' | CustomMockFunction;

// A factory can depend on the runner globals of the entry that registered it.
const factories = getGlobalState<Array<CustomMockFunction | undefined>>('autoSpy', () => []);

// Re-selecting a runner in the same entry keeps the same factory and its cached spies.
const jasmineFactory: CustomMockFunction = name => jasmine.createSpy(name);
// istanbul ignore next
const jestFactory: CustomMockFunction = name => jest.fn().mockName(name);
// istanbul ignore next
const vitestFactory: CustomMockFunction = name => funcGetGlobal().vi.fn().mockName(name);

const resolveFactory = (type: SpyType): CustomMockFunction | undefined => {
  if (type === 'jasmine') {
    return jasmineFactory;
  }
  // istanbul ignore if: because it is run with jasmine
  if (type === 'jest') {
    return jestFactory;
  }
  // istanbul ignore if: because it is run with jasmine
  if (type === 'vitest') {
    return vitestFactory;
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
