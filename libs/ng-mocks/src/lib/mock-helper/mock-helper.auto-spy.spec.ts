import funcGetGlobal from '../common/func.get-global';

import { ngMocks } from './mock-helper';
import { getProviderSpyFactory } from './mock-helper.auto-spy';

// The two runners expose the same mock marker. The real factories run in the
// Jest and Vitest projects. Check selection without calling either runner here.
describe('mock-helper.auto-spy:provider factories', () => {
  it('selects separate factories for Jest and Vitest', () => {
    const spy = { _isMockFunction: true, mockName: () => undefined };
    const globals = funcGetGlobal();
    const original = Object.getOwnPropertyDescriptor(globals, 'vi');
    const originalJest = Object.getOwnPropertyDescriptor(
      globals,
      'jest',
    );
    expect(getProviderSpyFactory(spy)).toBeUndefined();
    try {
      globals.jest = {};
      const jestFactory = getProviderSpyFactory(spy);
      globals.vi = {};
      const vitestFactory = getProviderSpyFactory(spy);
      expect(jestFactory).toBeDefined();
      expect(vitestFactory).toBeDefined();
      expect(vitestFactory).not.toBe(jestFactory);
    } finally {
      if (originalJest) {
        Object.defineProperty(globals, 'jest', originalJest);
      } else {
        delete globals.jest;
      }
      if (original) {
        Object.defineProperty(globals, 'vi', original);
      } else {
        delete globals.vi;
      }
    }
  });

  it('retains the registered ESM factory for supplied spies while automatic spies are disabled', () => {
    const makeSpy = () => () => 'esm';
    ngMocks.autoSpy(makeSpy);
    ngMocks.autoSpy('default');
    try {
      expect(
        getProviderSpyFactory({
          _isMockFunction: true,
          mockName: () => undefined,
        }),
      ).toBe(makeSpy);
    } finally {
      ngMocks.autoSpy('reset');
      ngMocks.autoSpy('reset');
    }
  });

  it('leaves a custom stub without a runner API alone', () => {
    ngMocks.autoSpy('default');
    try {
      const spy = ngMocks.stub({ echo: () => '' }, 'echo');
      expect(getProviderSpyFactory(spy)).toBeUndefined();
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
