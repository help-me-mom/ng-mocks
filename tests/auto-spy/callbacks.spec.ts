import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockService,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class TargetService {
  public label = 'real';

  public read(): string {
    return this.label;
  }
}

describe('auto-spy:callbacks', () => {
  ngMocks.faster();
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  it('updates a generated method attached to a nested callback', async () => {
    const token = new InjectionToken<{
      action: (() => string) & { read: () => string };
    }>('action');
    MockInstance(token, () => ({
      action: Object.assign(() => 'called', {
        read: MockService(TargetService).read,
      }),
    }));
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(previous.action.read()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      const current = ngMocks.get(token);
      expect(current.action()).toBe('called');
      expect(current.action.read()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('tracks a one-shot factory on a method attached to another spy', async () => {
    const token = new InjectionToken<
      (() => string) & { read: () => string }
    >('action');
    MockInstance(token, () => {
      const read = MockService(TargetService).read;
      const action = MockService<() => string>(() => 'real');
      return Object.assign(action, { read });
    });
    const builder = MockBuilder().mock(token);
    await builder;
    ngMocks.autoSpy(() => {
      ngMocks.autoSpy('reset');
      return () => 'once';
    });
    const previous = ngMocks.get(token);
    expect(previous.read()).toBe('once');
    expect(previous()).toBeUndefined();
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(token).read()).toBeUndefined();
  });

  it('keeps a callback with an unrelated prototype and a lazy getter', async () => {
    const token = new InjectionToken<{ action: () => string }>(
      'action',
    );
    let reads = 0;
    MockInstance(token, () => {
      const action = () => 'called';
      Object.defineProperty(action, 'prototype', {
        value: { read: MockService(TargetService).read },
      });
      Object.defineProperty(action, 'service', {
        get: () => {
          reads += 1;
          return MockService(TargetService);
        },
      });
      return { action };
    });
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      const current = ngMocks.get(token);
      expect(current.action === previous.action).toBe(true);
      expect(current.action()).toBe('called');
      expect(reads).toBe(0);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('updates a generated method inside a nested collection', async () => {
    const token = new InjectionToken<{
      group: { services: TargetService[] };
    }>('services');
    MockInstance(token, () => ({
      group: { services: [MockService(TargetService)] },
    }));
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(previous.group.services[0].read()).toBeUndefined();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(token) === previous).toBe(true);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token).group.services[0].read()).toBe(
        'custom',
      );
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('updates a generated method stored in a map value', async () => {
    const token = new InjectionToken<Map<string, TargetService>>(
      'services',
    );
    MockInstance(
      token,
      () => new Map([['service', MockService(TargetService)]]),
    );
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(previous.get('service')!.read()).toBeUndefined();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(token)).toBe(previous);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token).get('service')!.read()).toBe(
        'custom',
      );
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('updates a mock used as a nested map key', async () => {
    const token = new InjectionToken<{
      byService: Map<TargetService, string>;
    }>('labels');
    MockInstance(token, () => ({
      byService: new Map([[MockService(TargetService), 'label']]),
    }));
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(
      previous.byService.keys().next().value!.read(),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      const current = ngMocks.get(token);
      expect(current.byService.keys().next().value!.read()).toBe(
        'custom',
      );
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('updates a mock inside a nested set', async () => {
    const token = new InjectionToken<{
      services: Set<TargetService>;
    }>('services');
    MockInstance(token, () => ({
      services: new Set([MockService(TargetService)]),
    }));
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(
      previous.services.values().next().value!.read(),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(
        ngMocks.get(token).services.values().next().value!.read(),
      ).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('reuses a mock map until the spy factory changes', async () => {
    const token = new InjectionToken<Map<string, string>>('mock map');
    MockInstance(token, () =>
      MockService<Map<string, string>>(new Map<string, string>()),
    );
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(previous.get('key')).toBeUndefined();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(token) === previous).toBe(true);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token).get('key')).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('reuses a mock set without calling its methods', async () => {
    const token = new InjectionToken<Set<string>>('mock set');
    let calls = 0;
    MockInstance(token, () => {
      const mock = MockService<Set<string>>(new Set<string>());
      mock.forEach = () => {
        calls += 1;
      };
      return mock;
    });
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    TestBed.resetTestingModule();
    await builder;

    expect(ngMocks.get(token) === previous).toBe(true);
    expect(calls).toBe(0);
  });

  it('reuses cyclic maps and sets without invoking custom iterators', async () => {
    let reads = 0;
    const token = new InjectionToken<Map<string, Set<object>>>(
      'cycle',
    );
    const nested = new Set<object>();
    const collection = new Map([['nested', nested]]);
    nested.add(collection);
    Object.defineProperty(nested, 'forEach', {
      get: () => {
        reads += 1;
        throw new Error('unexpected read');
      },
    });
    let creations = 0;
    MockInstance(token, () => {
      creations += 1;
      return collection;
    });
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(creations).toBe(1);
      expect(reads).toBe(0);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('reuses cyclic containers without reading nested getters', async () => {
    const token = new InjectionToken<{ items: object[] }>('items');
    let reads = 0;
    const items: object[] = [
      {
        get service() {
          reads += 1;
          return MockService(TargetService);
        },
      },
    ];
    items.push(items);
    MockInstance(token, () => ({ items }));
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(reads).toBe(0);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('allows an opaque nested object in a callback result', async () => {
    const nested = new Proxy(
      {},
      {
        ownKeys: (): never => {
          throw new Error('unavailable');
        },
      },
    );
    const token = new InjectionToken<{ nested: object }>('opaque');
    MockInstance(token, () => ({ nested }));
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(previous.nested === nested).toBe(true);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      const current = ngMocks.get(token);
      expect(current === previous).toBe(false);
      expect(current.nested === nested).toBe(true);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('reuses a token value when a proxy hides a property descriptor', async () => {
    const hidden = Symbol('hidden');
    const token = new InjectionToken<{ label: string }>('proxy');
    MockInstance(
      token,
      () =>
        new Proxy(
          { label: 'visible', [hidden]: 'private' },
          {
            getOwnPropertyDescriptor: (target, key) =>
              key === hidden
                ? undefined
                : Object.getOwnPropertyDescriptor(target, key),
          },
        ),
    );
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(previous.label).toBe('visible');
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('updates a generated callback used as a callable replacement', async () => {
    const token = new InjectionToken<() => string>('callback');
    MockInstance(token, () => {
      const callback = () => 'original';
      return ngMocks.stub(
        callback,
        MockService<typeof callback>(callback),
      );
    });
    const builder = MockBuilder().mock(token);
    await builder;
    const previous = ngMocks.get(token);
    expect(previous()).toBeUndefined();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(token) === previous).toBe(true);
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token)()).toBe('custom');
      expect(previous()).toBeUndefined();
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('refreshes generated methods copied to a callable partial', async () => {
    const partial = Object.assign(() => 'called', {
      label: 'custom',
    });
    MockInstance(TargetService, () => partial);
    const builder = MockBuilder().mock(TargetService);
    await builder;
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      const current = ngMocks.get(TargetService);
      expect(typeof current).toBe('function');
      expect(current.read()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('updates a generated mock returned inside a token value', async () => {
    const token = new InjectionToken<{ nested: TargetService }>(
      'service',
    );
    MockInstance(token, () => ({
      nested: MockService(TargetService),
    }));
    const builder = MockBuilder().mock(token);
    await builder;
    expect(ngMocks.get(token).nested.read()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token).nested.read()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
