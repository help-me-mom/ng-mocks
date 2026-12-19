import {
  Component,
  Inject,
  Injectable,
  InjectionToken,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockProvider,
  MockRender,
  MockService,
  ngMocks,
} from 'ng-mocks';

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

const FIRST = new InjectionToken<TargetService>('first');
const SECOND = new InjectionToken<TargetService>('second');

@Injectable()
class FakeClient {
  public readonly service = MockService(TargetService);
}

@NgModule({})
class SupportModule {}

describe('ngMocks.faster:customizations', () => {
  ngMocks.faster();

  it('refreshes a module service first requested by a component provider', async () => {
    const label = new InjectionToken<string>('label');
    @Component({
      selector: 'target-service-label',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [MockProvider(label)],
    })
    class HostComponent {
      public constructor(@Inject(label) public value: string) {}
    }

    MockInstance(
      label,
      () => ngMocks.get(TargetService).read() || 'empty',
    );
    const builder = MockBuilder(HostComponent).provide({
      provide: TargetService,
      useFactory: () => MockService(TargetService),
    });
    try {
      await builder;
      expect(
        TestBed.createComponent(HostComponent).componentInstance
          .value,
      ).toBe('empty');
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
  });

  it('restores the injector after nested mock callbacks', async () => {
    const label = new InjectionToken<string>('label');
    MockInstance(label, (_value, injector) =>
      injector!.get(TargetService).read(),
    );
    try {
      await MockBuilder()
        .mock(label)
        .mock(TargetService, { read: () => 'nested' });
      const injector = ngMocks.get(Injector);
      const get = injector.get;

      expect(ngMocks.get(label)).toBe('nested');
      expect(injector.get).toBe(get);
      expect(injector.get(TargetService).read()).toBe('nested');
    } finally {
      MockInstance(label);
    }
  });

  it('leaves service data alone when creating a render point', async () => {
    let reads = 0;
    @Injectable()
    class Service {
      public readonly options = new Proxy(
        {},
        {
          ownKeys: () => {
            reads += 1;
            return [];
          },
        },
      );
    }

    await MockBuilder(Service);
    const point = MockRender(Service).point;
    expect(reads).toBe(0);
    expect(point.componentInstance).toBe(ngMocks.get(Service));
  });

  it('refreshes a nested mock in a class injected by a token callback', async () => {
    const label = new InjectionToken<string>('label');
    MockInstance(
      label,
      (_value, injector) =>
        injector!.get(FakeClient).service.read() || 'empty',
    );
    const builder = MockBuilder().mock(label).provide(FakeClient);
    try {
      await builder;
      expect(ngMocks.get(label)).toBe('empty');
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
  });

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
  });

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

  it('tracks a stub created in a factory', async () => {
    const builder = MockBuilder().provide({
      provide: TargetService,
      useFactory: () => {
        const service = new TargetService();
        ngMocks.stub(service, 'read');
        return service;
      },
    });
    await builder;
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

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
      await builder;
      expect(ngMocks.get(label)).toBe('empty');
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
  });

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
      await builder;
      expect(ngMocks.get(label)).toBe('empty');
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
  });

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
      await builder;
      expect(ngMocks.get(label)).toBe('empty');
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
  });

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
      await builder;
      expect(ngMocks.get(label)).toBe('empty');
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
  });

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
    await MockBuilder().provide([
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

    expect(ngMocks.get(other) === unrelated).toBe(true);
    reads = 0;
    const current = ngMocks.get(token);
    expect(reads).toBe(0);
    expect(current.injector.get(other) === unrelated).toBe(true);
  });

  it('updates a factory mock resolved through the module injector', async () => {
    const builder = MockBuilder().provide({
      provide: TargetService,
      useFactory: () => MockService(TargetService),
    });
    await builder;
    expect(
      ngMocks.get(Injector).get(TargetService).read(),
    ).toBeUndefined();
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
  });

  it('updates the mock returned to an injected consumer', async () => {
    const builder = MockBuilder().provide([
      TargetConsumer,
      {
        provide: TargetService,
        useFactory: () => MockService(TargetService),
      },
    ]);
    await builder;
    expect(
      ngMocks.get(TargetConsumer).service.read(),
    ).toBeUndefined();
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
  });

  it('updates a generated callback provided by a factory', async () => {
    const read = new InjectionToken<() => string>('read');
    const builder = MockBuilder().provide({
      provide: read,
      useFactory: () => MockService<() => string>(() => 'real'),
    });
    await builder;
    expect(ngMocks.get(read)()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(read)()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('refreshes a factory-created service after the spy default changes', async () => {
    const builder = MockBuilder().provide({
      provide: TargetService,
      useFactory: () => MockService(TargetService),
    });
    await builder;
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('discards the second mock when its instance scope ends', async () => {
    const builder = MockBuilder().provide([
      { ...MockProvider(TargetService), provide: FIRST },
      { ...MockProvider(TargetService), provide: SECOND },
    ]);
    await builder;
    expect(ngMocks.get(FIRST).read()).toBeUndefined();
    MockInstance.remember();
    try {
      MockInstance(TargetService, 'read', () => 'temporary');
      expect(ngMocks.get(SECOND).read()).toBe('temporary');
    } finally {
      MockInstance.restore();
    }

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(FIRST).read()).toBeUndefined();
    expect(ngMocks.get(SECOND).read()).toBeUndefined();
  });

  it('discards a temporary default applied to the second mock', async () => {
    const builder = MockBuilder().provide([
      { ...MockProvider(TargetService), provide: FIRST },
      { ...MockProvider(TargetService), provide: SECOND },
    ]);
    await builder;
    expect(ngMocks.get(FIRST).read()).toBeUndefined();
    ngMocks.defaultMock(TargetService, () => ({
      read: () => 'temporary',
    }));
    try {
      expect(ngMocks.get(SECOND).read()).toBe('temporary');
    } finally {
      ngMocks.defaultMock(TargetService);
    }

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(FIRST).read()).toBeUndefined();
    expect(ngMocks.get(SECOND).read()).toBeUndefined();
  });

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
