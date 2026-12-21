import { Injectable, InjectionToken, NgModule } from '@angular/core';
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

const FIRST = new InjectionToken<TargetService>('first');

@NgModule({})
class SupportModule {}

/**
 * A customization can capture another service or hide a generated spy inside a provider.
 * Check that only a changed dependency of the instantiated mock prevents reuse.
 */
describe('ngMocks.faster:customizations:kept module factory', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('tracks a nested factory from a kept module', async () => {
    const label = new InjectionToken<string>('label');
    MockInstance(
      label,
      (_value, injector) => injector!.get(FIRST).read() || 'empty',
    );
    const builder = MockBuilder()
      .mock(label)
      .keep({
        ngModule: SupportModule,
        providers: [
          {
            provide: FIRST,
            useFactory: () => MockService(TargetService),
          },
        ],
      });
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
        expect(ngMocks.get(FIRST).read()).toBe('custom');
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

describe('ngMocks.faster:customizations:distinct factory token', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('tracks a nested factory when its token differs from the mocked class', async () => {
    const label = new InjectionToken<string>('label');
    MockInstance(
      label,
      (_value, injector) => injector!.get(FIRST).read() || 'empty',
    );
    const builder = MockBuilder()
      .mock(label)
      .provide({
        provide: FIRST,
        useFactory: () => MockService(TargetService),
      });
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
        expect(ngMocks.get(FIRST).read()).toBe('custom');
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

describe('ngMocks.faster:customizations:token callback injection', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('tracks a factory first injected by a token callback', async () => {
    const label = new InjectionToken<string>('label');
    MockInstance(
      label,
      (_value, injector) =>
        injector!.get(TargetService).read() || 'empty',
    );
    const builder = MockBuilder()
      .mock(label)
      .provide({
        provide: TargetService,
        useFactory: () => MockService(TargetService),
      });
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
        expect(ngMocks.get(TargetService).read()).toBe('custom');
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

describe('ngMocks.faster:customizations:factory dependencies', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('tracks a nested factory after Angular injects its dependencies', async () => {
    const name = new InjectionToken<string>('name');
    const label = new InjectionToken<string>('label');
    MockInstance(
      label,
      (_value, injector) =>
        injector!.get(TargetService).read() || 'empty',
    );
    const builder = MockBuilder()
      .mock(label)
      .provide([
        { provide: name, useValue: 'client' },
        {
          provide: TargetService,
          deps: [name],
          useFactory: (prefix: string) =>
            MockService(TargetService, prefix),
        },
      ]);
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
        expect(ngMocks.get(TargetService).read()).toBe('custom');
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

describe('ngMocks.faster:customizations:generated callback', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates a generated callback provided by a factory', async () => {
    const read = new InjectionToken<() => string>('read');
    const builder = MockBuilder().provide({
      provide: read,
      useFactory: () => MockService<() => string>(() => 'real'),
    });
    const compiled = await builder;
    expect(ngMocks.get(read)()).toBeUndefined();
    TestBed.resetTestingModule();
    expect((await builder) === compiled).toBe(true);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(read)()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:customizations:factory service', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a factory-created service after the spy default changes', async () => {
    const builder = MockBuilder().provide({
      provide: TargetService,
      useFactory: () => MockService(TargetService),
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
