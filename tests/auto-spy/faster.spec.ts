import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockProvider,
  MockService,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

const API = new InjectionToken<{ nested: TargetService }>('api');

@NgModule({
  providers: [
    { provide: API, useValue: { nested: new TargetService() } },
  ],
})
class TargetModule {}

describe('auto-spy:faster', () => {
  ngMocks.faster();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  it('records a one-shot factory even when it restores the previous one', async () => {
    const builder = MockBuilder().mock(TargetService);
    await builder;
    ngMocks.autoSpy(() => {
      ngMocks.autoSpy('reset');
      return () => 'once';
    });
    expect(ngMocks.get(TargetService).read()).toBe('once');
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('updates methods inside a mocked value provider', async () => {
    const builder = MockBuilder().mock(TargetModule);
    await builder;
    expect(ngMocks.get(API).nested.read()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(API).nested.read()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('tracks a mock returned by a token callback', async () => {
    const token = new InjectionToken<TargetService>('service');
    const builder = MockBuilder().mock(token);
    MockInstance(token, () => MockService(TargetService));
    try {
      await builder;
      expect(ngMocks.get(token).read()).toBeUndefined();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).read()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
    } finally {
      MockInstance(token);
    }
  });

  it('tracks two providers that mock the same class at different times', async () => {
    const first = new InjectionToken<TargetService>('first');
    const second = new InjectionToken<TargetService>('second');
    const builder = MockBuilder().provide([
      { ...MockProvider(TargetService), provide: first },
      { ...MockProvider(TargetService), provide: second },
    ]);
    await builder;
    expect(ngMocks.get(first).read()).toBeUndefined();
    ngMocks.autoSpy(() => () => 'temporary');
    try {
      expect(ngMocks.get(second).read()).toBe('temporary');
    } finally {
      ngMocks.autoSpy('reset');
    }

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(first).read()).toBeUndefined();
    expect(ngMocks.get(second).read()).toBeUndefined();
  });

  it('keeps a module that only supplied a primitive value', async () => {
    let compilations = 0;
    const builder = MockBuilder()
      .mock('count', 0)
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    expect(ngMocks.get('count')).toBe(0);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get('count')).toBe(0);
      expect(compilations).toBe(1);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('keeps a precise replacement without reading its getters', async () => {
    let compilations = 0;
    let reads = 0;
    const replacement = {
      get read() {
        reads += 1;
        return () => 'real';
      },
    };
    const builder = MockBuilder()
      .mock(TargetService, replacement, { precise: true })
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    expect(ngMocks.get(TargetService) === replacement).toBe(true);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(TargetService) === replacement).toBe(true);
      expect(compilations).toBe(1);
      expect(reads).toBe(0);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('uses the new spy factory after creating a mock with empty methods', async () => {
    const builder = MockBuilder().mock(TargetService);
    await builder;
    const previous = ngMocks.get(TargetService);
    expect(previous.read()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('custom');
      expect(previous.read()).toBeUndefined();
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('discards spies created by a temporary factory after restoring the default', async () => {
    let compilations = 0;
    const builder = MockBuilder()
      .mock(TargetService)
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;

    // The provider first creates the mock when the service is requested.
    ngMocks.autoSpy(() => () => 'temporary');
    try {
      expect(ngMocks.get(TargetService).read()).toBe('temporary');
    } finally {
      ngMocks.autoSpy('reset');
    }
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
    expect(compilations).toBe(2);
  });

  it('reuses the module when the factory changes before first injection', async () => {
    let compilations = 0;
    const builder = MockBuilder()
      .mock(TargetService)
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      const current = ngMocks.get(TargetService);
      expect(current.read()).toBe('custom');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(current);
      expect(compilations).toBe(1);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
