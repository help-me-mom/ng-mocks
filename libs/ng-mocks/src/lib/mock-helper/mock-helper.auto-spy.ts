import funcGetGlobal from '../common/func.get-global';
import { getGlobalState } from '../common/ng-mocks-universe';
import { isJasmineSpy } from '../mock-service/helper.mock';
import { registerMockFunction } from '../mock-service/helper.mock-service';
import { customSpyFactories } from '../mock-service/helper.spy-changed';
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

// Explicit provider spies can be supplied even when automatic spies are disabled.
export const getProviderSpyFactory = (source: object) => {
  if (Object.getOwnPropertyDescriptor(source, '_isMockFunction')?.value && 'mockName' in source) {
    // Native ESM can supply the runner only through a registered custom factory.
    if (funcGetGlobal().vi || typeof jest !== 'undefined') {
      return funcGetGlobal().vi ? vitestFactory : jestFactory;
    }
    for (let index = factories.length - 1; index >= 0; index -= 1) {
      const factory = factories[index];
      if (factory && factory !== jasmineFactory) {
        return factory;
      }
    }
    return undefined;
  }
  return isJasmineSpy(source) ? jasmineFactory : undefined;
};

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

  if (type !== 'default') {
    customSpyFactories.set(type, true);
    return type;
  }
  return undefined;
};

export default (type: SpyType | 'reset') => {
  if (type === 'reset') {
    factories.pop();
  } else {
    factories.push(resolveFactory(type));
  }

  registerMockFunction(factories[factories.length - 1]);
};
