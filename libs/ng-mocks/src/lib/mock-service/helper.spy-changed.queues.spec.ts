import { ngMocks } from '../mock-helper/mock-helper';

import mockFunction from './helper.mock-function';
import {
  observeStubPlan,
  snapshotSpyDefault,
} from './helper.spy-changed';

/**
 * Runner implementations expose one-time returns differently. The shared
 * package suites exercise native queues. Check fallback selection without
 * consuming a queued implementation or calling the supplied spy.
 */
describe('snapshotSpyDefault:queues', () => {
  it('keeps the latest provider default behind a queued return', () => {
    const queued = () => 'queued';
    let next = () => 'initial';
    const source = Object.assign(() => next(), {
      _isMockFunction: true,
      mock: {},
      getMockImplementation: () => next,
      mockImplementationOnce: (value: () => string) => {
        next = value;
      },
      mockImplementation: (value: () => string) => {
        if (next !== queued) {
          next = value;
        }
      },
    });
    let local = () => 'local';
    ngMocks.autoSpy(() => source);
    try {
      expect(mockFunction('read')).toBe(source);
      source.mockImplementationOnce(queued);
      source.mockImplementation(() => 'updated');
      snapshotSpyDefault(source)({
        mockImplementation: (value: () => string) => {
          local = value;
        },
      });
      expect(local()).toBe('updated');
      expect(next).toBe(queued);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('uses the child default when the provider argument match has been reset', () => {
    const match = {
      _isMockFunction: true,
      getMockImplementation: () => undefined,
    };
    const source = Object.assign(() => 'original', {
      _isMockFunction: true,
      whenCalledWith: () => match,
      getMockImplementation: () => () => 'given',
    });
    observeStubPlan(source);
    source.whenCalledWith();
    let local = () => 'child';
    snapshotSpyDefault(source)({
      whenCalledWith: () => ({
        mockImplementation: (value: () => string) => {
          local = value;
        },
      }),
    });
    expect(local()).toBe('child');
  });

  it('captures a minimal custom spy without a mock state property', () => {
    const source = Object.assign(() => 'given', {
      _isMockFunction: true,
      getMockImplementation: () => () => 'given',
      mockImplementationOnce: () => undefined,
    });
    ngMocks.autoSpy(() => source);
    try {
      const spy = mockFunction('read');
      source.mockImplementationOnce();
      let local = () => 'local';
      snapshotSpyDefault(spy)({
        mockImplementation: (value: () => string) => {
          local = value;
        },
      });
      expect(local()).toBe('given');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
