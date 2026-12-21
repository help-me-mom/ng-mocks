import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockService,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

class TargetService {
  public label = 'real';

  public read(): string {
    return this.label;
  }
}

/**
 * Spies inside client options can be nested in collections or inherited by their entries.
 * Check that cache comparisons handle cycles and stubbed collection methods.
 */
describe('ngMocks.faster:auto-spy:client collections', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('service array', () => {
    ngMocks.faster();

    it('updates a mock in a collection on a nested service instance', async () => {
      class Group {
        public readonly services = [MockService(TargetService)];
      }

      const token = new InjectionToken<{ group: Group }>('group');
      MockInstance(token, () => ({ group: new Group() }));
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.group.services[0].read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).group.services[0].read()).toBe(
          'custom',
        );
        expect(previous.group.services[0].read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('nested client collections', () => {
    ngMocks.faster();

    it('updates a generated method inside nested collections on a client', async () => {
      class ClientGroup {
        public readonly options = {
          services: [MockService(TargetService)],
        };
      }

      const token = new InjectionToken<{ client: ClientGroup }>(
        'client',
      );
      MockInstance(token, () => ({ client: new ClientGroup() }));
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(
        previous.client.options.services[0].read(),
      ).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(current.client.options.services[0].read()).toBe(
          'custom',
        );
        expect(
          previous.client.options.services[0].read(),
        ).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('cyclic client options', () => {
    ngMocks.faster();

    it('keeps cyclic client options without inspecting unrelated service dependencies', async () => {
      let reads = 0;
      const dependency = new Proxy(new TargetService(), {
        ownKeys: () => {
          reads += 1;
          return [];
        },
      });
      class ClientGroup {
        public readonly options = new Map<string, object>();

        public constructor() {
          this.options.set('services', [dependency]);
          this.options.set('parent', this.options);
        }
      }

      const token = new InjectionToken<{ client: ClientGroup }>(
        'client',
      );
      MockInstance(token, () => ({ client: new ClientGroup() }));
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

  describe('inherited collection methods', () => {
    ngMocks.faster();

    it('updates inherited mock methods in a collection on a nested service instance', async () => {
      class Group {
        // A direct mock in the same array would also invalidate the cache.
        public readonly services: TargetService[] = [
          Object.create(MockService(TargetService)),
        ];
      }

      const token = new InjectionToken<{ group: Group }>('group');
      MockInstance(token, () => ({ group: new Group() }));
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.group.services[0].read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).group.services[0].read()).toBe(
          'custom',
        );
        expect(previous.group.services[0].read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('stubbed map method', () => {
    ngMocks.faster();

    it('tracks entries of a real map with a stubbed method', async () => {
      const token = new InjectionToken<Map<string, TargetService>>(
        'services',
      );
      MockInstance(token, () => {
        const services = new Map([
          ['service', MockService(TargetService)],
        ]);
        ngMocks.stubMember(services, 'clear', () => undefined);
        return services;
      });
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
        const current = ngMocks.get(token);
        current.clear();
        expect(current.get('service')!.read()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
