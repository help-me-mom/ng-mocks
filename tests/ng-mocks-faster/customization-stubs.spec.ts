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

/**
 * A stub can wrap a generated spy or replace it with an explicit method.
 * Check that a change to the spy factory only refreshes stubs that still use the spy.
 */
describe('ngMocks.faster:customizations:wrapped token stub', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a stub wrapped by a token customization', async () => {
    MockInstance(FIRST, () => {
      const service = new TargetService();
      ngMocks.stub(service, 'read');
      const read = service.read;
      service.read = () => read() || 'fallback';
      return service;
    });
    const builder = MockBuilder().mock(FIRST);
    try {
      await builder;
      const previous = ngMocks.get(FIRST);
      expect(previous.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(FIRST)).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(FIRST).read()).toBe('custom');
        expect(previous.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
    } finally {
      MockInstance(FIRST);
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:customizations:explicit token stub', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses an explicitly stubbed service alongside an unused provider', async () => {
    MockInstance(FIRST, () => {
      const service = new TargetService();
      ngMocks.stub(service, 'read');
      ngMocks.stubMember(service, 'read', () => 'configured');
      return service;
    });
    const builder = MockBuilder()
      .mock(FIRST)
      .provide(MockProvider(TargetService));
    try {
      await builder;
      const previous = ngMocks.get(FIRST);
      expect(previous.read()).toBe('configured');
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(FIRST)).toBe(previous);
        expect(ngMocks.get(FIRST).read()).toBe('configured');
      } finally {
        ngMocks.autoSpy('reset');
      }
    } finally {
      MockInstance(FIRST);
    }
  });
});

describe('ngMocks.faster:customizations:factory stub', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('tracks a stub created in a factory', async () => {
    const builder = MockBuilder().provide({
      provide: TargetService,
      useFactory: () => {
        const service = new TargetService();
        ngMocks.stub(service, 'read');
        return service;
      },
    });
    const compiled = await builder;
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
    TestBed.resetTestingModule();
    expect((await builder) === compiled).toBe(true);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:customizations:explicit provider method', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses an explicit provider when its only method replaces the spy', async () => {
    const builder = MockBuilder().provide(
      MockProvider(TargetService, { read: () => 'fixed' }),
    );
    await builder;
    const previous = ngMocks.get(TargetService);
    expect(previous.read()).toBe('fixed');
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);
      expect(previous.read()).toBe('fixed');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
