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
