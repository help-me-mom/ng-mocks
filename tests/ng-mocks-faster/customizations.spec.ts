import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

const FIRST = new InjectionToken<TargetService>('first');
const SECOND = new InjectionToken<TargetService>('second');

/**
 * Two providers can create mocks of the same service with different customizations.
 * Discard temporary customizations and reuse both mocks when the customization stays the same.
 */
describe('ngMocks.faster:customizations:temporary instance scope', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards the second mock when its instance scope ends', async () => {
    const builder = MockBuilder().provide([
      { ...MockProvider(TargetService), provide: FIRST },
      { ...MockProvider(TargetService), provide: SECOND },
    ]);
    const compiled = await builder;
    expect(ngMocks.get(FIRST).read()).toBeUndefined();
    TestBed.resetTestingModule();
    expect((await builder) === compiled).toBe(true);

    MockInstance.remember();
    try {
      MockInstance(TargetService, 'read', () => 'temporary');
      expect(ngMocks.get(SECOND).read()).toBe('temporary');
    } finally {
      MockInstance.restore();
    }

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(FIRST).read()).toBeUndefined();
    expect(ngMocks.get(SECOND).read()).toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:customizations:temporary default', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards a temporary default applied to the second mock', async () => {
    const builder = MockBuilder().provide([
      { ...MockProvider(TargetService), provide: FIRST },
      { ...MockProvider(TargetService), provide: SECOND },
    ]);
    const compiled = await builder;
    expect(ngMocks.get(FIRST).read()).toBeUndefined();
    TestBed.resetTestingModule();
    expect((await builder) === compiled).toBe(true);

    ngMocks.defaultMock(TargetService, () => ({
      read: () => 'temporary',
    }));
    try {
      expect(ngMocks.get(SECOND).read()).toBe('temporary');
    } finally {
      ngMocks.defaultMock(TargetService);
    }

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(FIRST).read()).toBeUndefined();
    expect(ngMocks.get(SECOND).read()).toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:customizations:stable customization', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses both mocks when the customization stays the same', async () => {
    const builder = MockBuilder().provide([
      { ...MockProvider(TargetService), provide: FIRST },
      { ...MockProvider(TargetService), provide: SECOND },
    ]);
    ngMocks.defaultMock(TargetService, () => ({
      read: () => 'stable',
    }));
    try {
      await builder;
      const first = ngMocks.get(FIRST);
      const second = ngMocks.get(SECOND);
      expect(first.read()).toBe('stable');
      expect(second.read()).toBe('stable');

      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(FIRST)).toBe(first);
      expect(ngMocks.get(SECOND)).toBe(second);
    } finally {
      ngMocks.defaultMock(TargetService);
    }
  });
});
