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
  public read(): string {
    return 'original';
  }
}

const FACTORY = new InjectionToken<() => TargetService>('factory');
const PENDING = new InjectionToken<Promise<TargetService>>('pending');

@Injectable()
class ClientFactory {
  public getClient(): TargetService {
    return new TargetService();
  }
}

const CLIENT = new InjectionToken<ClientFactory>('client');
const API = new InjectionToken<{ readonly client: TargetService }>(
  'api',
);

class Client {
  public readonly api = MockService(TargetService);
}

class ClientGroup {
  public readonly client = new Client();
}

const GROUP = new InjectionToken<{ group: ClientGroup }>('group');

/**
 * A provider can return a mock through an injected factory, a promise or a nested client.
 * Check that a factory change refreshes captured spies without reading unrelated getters.
 */
describe('ngMocks.faster:factory results', () => {
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => {
    MockInstance(TargetService);
    MockInstance(FACTORY);
    MockInstance(PENDING);
    MockInstance(ClientFactory);
    MockInstance(CLIENT);
    MockInstance(API);
    MockInstance(GROUP);
    ngMocks.autoSpy('reset');
  });

  describe('nested client', () => {
    ngMocks.faster();

    it('updates the mock held by a nested client after a spy factory change', async () => {
      MockInstance(GROUP, () => ({ group: new ClientGroup() }));
      const builder = MockBuilder().mock(GROUP);
      await builder;
      const previous = ngMocks.get(GROUP);
      expect(previous.group.client.api.read()).toBeUndefined();
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(GROUP)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(GROUP).group.client.api.read()).toBe(
          'custom',
        );
        expect(previous.group.client.api.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('wrapped token mock', () => {
    ngMocks.faster();

    it('refreshes a generated mock wrapped inside a token customization', async () => {
      MockInstance(CLIENT, () => {
        const service = MockService(TargetService);
        const read = service.read;
        service.read = () => read() || 'fallback';
        return { getClient: () => service };
      });
      const builder = MockBuilder().mock(CLIENT);
      await builder;
      const previous = ngMocks.get(CLIENT).getClient();
      expect(previous.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(CLIENT).getClient()).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(CLIENT).getClient().read()).toBe('custom');
        expect(previous.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('injected factory', () => {
    ngMocks.faster();

    it('updates the mock returned by an injected factory without invoking it during discovery', async () => {
      let calls = 0;
      MockInstance(FACTORY, () => {
        const service = MockService(TargetService);
        return () => {
          calls += 1;
          return service;
        };
      });
      const builder = MockBuilder().mock(FACTORY);
      await builder;
      const initial = ngMocks.get(FACTORY);
      expect(calls).toBe(0);
      expect(initial().read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(FACTORY)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(FACTORY);
        expect(calls).toBe(1);
        expect(current().read()).toBe('custom');
        expect(initial().read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('deferred result', () => {
    ngMocks.faster();

    it('updates a mock that resolves after the provider returns', async () => {
      MockInstance(PENDING, () => {
        const service = MockService(TargetService);
        return Promise.resolve().then(() => service);
      });
      const builder = MockBuilder().mock(PENDING);
      await builder;
      const previous = await ngMocks.get(PENDING);
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(await ngMocks.get(PENDING)).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = await ngMocks.get(PENDING);
        expect(current.read()).toBe('custom');
        expect(previous.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('customized factory method', () => {
    ngMocks.faster();

    it('updates a mock captured by a customized service method', async () => {
      let calls = 0;
      MockInstance(ClientFactory, () => {
        const service = MockService(TargetService);
        return {
          getClient: () => {
            calls += 1;
            return service;
          },
        };
      });
      const builder = MockBuilder().mock(ClientFactory);
      await builder;
      const initial = ngMocks.get(ClientFactory);
      expect(calls).toBe(0);
      expect(initial.getClient().read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(ClientFactory)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(ClientFactory);
        expect(calls).toBe(1);
        expect(current.getClient().read()).toBe('custom');
        expect(initial.getClient().read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('token getter', () => {
    ngMocks.faster();

    it('updates a captured mock without invoking the token getter during discovery', async () => {
      let reads = 0;
      MockInstance(API, () => {
        const client = MockService(TargetService);
        return {
          get client() {
            reads += 1;
            return client;
          },
        };
      });
      const builder = MockBuilder().mock(API);
      await builder;
      const initial = ngMocks.get(API);
      expect(reads).toBe(0);
      expect(initial.client.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      // Formatting either object in the matcher would read the getter.
      expect(ngMocks.get(API) === initial).toBe(true);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(API);
        expect(reads).toBe(1);
        expect(current.client.read()).toBe('custom');
        expect(initial.client.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('token factory method', () => {
    ngMocks.faster();

    it('updates a mock captured by a factory method on a token value', async () => {
      MockInstance(CLIENT, () => {
        const service = MockService(TargetService);
        return { getClient: () => service };
      });
      const builder = MockBuilder().mock(CLIENT);
      await builder;
      const initial = ngMocks.get(CLIENT);
      expect(initial.getClient().read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(CLIENT)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(CLIENT);
        expect(current.getClient().read()).toBe('custom');
        expect(initial.getClient().read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
