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
