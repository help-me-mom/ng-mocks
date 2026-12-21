import { Injectable, InjectionToken, Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockService,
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

@Injectable()
class TargetConsumer {
  public constructor(public readonly service: TargetService) {}
}

@Injectable()
class FakeClient {
  public readonly service = MockService(TargetService);
}

/**
 * An injector can return a mock directly or through a callback or consumer.
 * Reuse these mocks without changing injector methods or inspecting unrelated providers.
 */
describe('ngMocks.faster:customizations:nested injector callbacks', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('restores the injector after nested mock callbacks', async () => {
    const label = new InjectionToken<string>('label');
    MockInstance(label, (_value, injector) =>
      injector!.get(TargetService).read(),
    );
    try {
      const builder = MockBuilder()
        .mock(label)
        .mock(TargetService, { read: () => 'nested' });
      await builder;
      const injector = ngMocks.get(Injector);
      const get = injector.get;

      expect(ngMocks.get(label)).toBe('nested');
      expect(injector.get).toBe(get);
      expect(injector.get(TargetService).read()).toBe('nested');

      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(Injector) === injector).toBe(true);
      expect(injector.get).toBe(get);
    } finally {
      MockInstance(label);
    }
  });
});

describe('ngMocks.faster:customizations:injected client', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a nested mock in a class injected by a token callback', async () => {
    const label = new InjectionToken<string>('label');
    MockInstance(
      label,
      (_value, injector) =>
        injector!.get(FakeClient).service.read() || 'empty',
    );
    const builder = MockBuilder().mock(label).provide(FakeClient);
    try {
      const compiled = await builder;
      expect(ngMocks.get(label)).toBe('empty');
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(FakeClient).service.read()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
    } finally {
      MockInstance(label);
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:customizations:unrelated injector providers', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('does not inspect unrelated providers retained by a factory injector', async () => {
    const token = new InjectionToken<{
      injector: Injector;
      service: TargetService;
    }>('target');
    const other = new InjectionToken<object>('other');
    let reads = 0;
    const unrelated = new Proxy(
      {},
      {
        ownKeys: () => {
          reads += 1;
          return [];
        },
      },
    );
    const builder = MockBuilder().provide([
      { provide: other, useFactory: () => unrelated },
      {
        provide: token,
        deps: [Injector],
        useFactory: (injector: Injector) => ({
          injector,
          service: MockService(TargetService),
        }),
      },
    ]);

    await builder;
    expect(ngMocks.get(other) === unrelated).toBe(true);
    reads = 0;
    const current = ngMocks.get(token);
    expect(reads).toBe(0);
    expect(current.injector.get(other) === unrelated).toBe(true);

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(token) === current).toBe(true);
    expect(reads).toBe(0);
  });
});

describe('ngMocks.faster:customizations:module injector', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates a factory mock resolved through the module injector', async () => {
    const builder = MockBuilder().provide({
      provide: TargetService,
      useFactory: () => MockService(TargetService),
    });
    const compiled = await builder;
    expect(
      ngMocks.get(Injector).get(TargetService).read(),
    ).toBeUndefined();
    TestBed.resetTestingModule();
    expect((await builder) === compiled).toBe(true);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(Injector).get(TargetService).read()).toBe(
        'custom',
      );
    } finally {
      ngMocks.autoSpy('reset');
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:customizations:injected consumer', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates the mock returned to an injected consumer', async () => {
    const builder = MockBuilder().provide([
      TargetConsumer,
      {
        provide: TargetService,
        useFactory: () => MockService(TargetService),
      },
    ]);
    const compiled = await builder;
    expect(
      ngMocks.get(TargetConsumer).service.read(),
    ).toBeUndefined();
    TestBed.resetTestingModule();
    expect((await builder) === compiled).toBe(true);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(TargetConsumer).service.read()).toBe(
        'custom',
      );
    } finally {
      ngMocks.autoSpy('reset');
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});
