import { Injectable, InjectionToken } from '@angular/core';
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
  public label = 'real';

  public read(): string {
    return this.label;
  }
}

/**
 * A callback result can retain spies in nested arrays, maps and sets.
 * Check entries and cycles without invoking collection mocks, custom iterators or getters.
 */
describe('ngMocks.faster:auto-spy:callback collections', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('nested service array', () => {
    ngMocks.faster();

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
      expect(console.warn).not.toHaveBeenCalled();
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
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('map value', () => {
    ngMocks.faster();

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
      expect(console.warn).not.toHaveBeenCalled();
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
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('nested map key', () => {
    ngMocks.faster();

    it('updates a mock used as a nested map key', async () => {
      const token = new InjectionToken<{
        byService: Map<TargetService, string>;
      }>('labels');
      MockInstance(token, () => ({
        byService: new Map([[MockService(TargetService), 'label']]),
      }));
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      const previous = ngMocks.get(token);
      expect(
        previous.byService.keys().next().value!.read(),
      ).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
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
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('nested set entry', () => {
    ngMocks.faster();

    it('updates a mock inside a nested set', async () => {
      const token = new InjectionToken<{
        services: Set<TargetService>;
      }>('services');
      MockInstance(token, () => ({
        services: new Set([MockService(TargetService)]),
      }));
      const builder = MockBuilder().mock(token);
      const compiled = await builder;
      const previous = ngMocks.get(token);
      expect(
        previous.services.values().next().value!.read(),
      ).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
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
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('mock map', () => {
    ngMocks.faster();

    it('reuses a mock map until the spy factory changes', async () => {
      const token = new InjectionToken<Map<string, string>>(
        'mock map',
      );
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
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).get('key')).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('mock set', () => {
    ngMocks.faster();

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
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('cyclic maps and sets', () => {
    ngMocks.faster();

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
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('cyclic array getters', () => {
    ngMocks.faster();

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
      expect(console.warn).not.toHaveBeenCalled();
    });
  });
});
