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
 * A factory result can retain a stale method or a copied partial after a reset.
 * Check that relevant changes rebuild the module without reading unrelated getters.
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

  describe('MockService partial', () => {
    ngMocks.faster();

    it('refreshes a partial copied by MockService in a provider factory', async () => {
      const shape = { read: () => 'first' };
      const builder = MockBuilder().provide({
        provide: TargetService,
        useFactory: () => MockService(TargetService, shape),
      });
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('first');
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      shape.read = () => 'second';
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('second');
      expect(initial.read()).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('ngMocks.stub partial', () => {
    ngMocks.faster();

    it('refreshes a partial copied by ngMocks.stub in a provider factory', async () => {
      const shape = { read: () => 'first' };
      const builder = MockBuilder().provide({
        provide: TargetService,
        useFactory: () => {
          const service = MockService(TargetService);
          ngMocks.stub(service, shape);
          return service;
        },
      });
      await builder;
      const previous = ngMocks.get(TargetService);
      expect(previous.read()).toBe('first');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      shape.read = () => 'second';
      await builder;
      expect(ngMocks.get(TargetService).read()).toBe('second');
      expect(previous.read()).toBe('first');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('new source method', () => {
    ngMocks.faster();

    it('refreshes a factory mock when its source gains a method', async () => {
      const source: { refresh?: () => string } = {};
      const api = new InjectionToken<typeof source>('api');
      const builder = MockBuilder().provide({
        provide: api,
        useFactory: () => MockService<typeof source>(source),
      });
      await builder;
      const previous = ngMocks.get(api);
      expect(previous.refresh).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(api)).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      source.refresh = () => 'real';
      await builder;
      expect(ngMocks.get(api).refresh!()).toBeUndefined();
      expect(previous.refresh).toBeUndefined();
      expect(source.refresh()).toBe('real');
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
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

  describe('returned method wrapper', () => {
    ngMocks.faster();

    it('refreshes a generated method wrapped by the service customization', async () => {
      MockInstance(TargetService, service => {
        const read = service.read;
        return { read: () => read() || 'fallback' };
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('in-place method wrapper', () => {
    ngMocks.faster();

    it('refreshes a generated method wrapped in place', async () => {
      MockInstance(TargetService, service => {
        const read = service.read;
        service.read = () => read() || 'fallback';
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('default parameter mutation', () => {
    ngMocks.faster();

    it('refreshes an in-place wrapper when a customization has a default parameter', async () => {
      MockInstance(TargetService, (service = new TargetService()) => {
        const read = service.read;
        service.read = () => read() || 'fallback';
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('default parameter return', () => {
    ngMocks.faster();

    it('refreshes a returned wrapper when a customization has a default parameter', async () => {
      MockInstance(TargetService, (service = new TargetService()) => {
        const read = service.read;
        return { read: () => read() || 'fallback' };
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('named method override', () => {
    ngMocks.faster();

    it('keeps a service when a named method override replaces its only spy', async () => {
      MockInstance(TargetService, 'read', () => 'fixed');
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fixed');
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService)).toBe(initial);
        expect(initial.read()).toBe('fixed');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('stubMember wrapper', () => {
    ngMocks.faster();

    it('updates a generated method wrapped with stubMember in a customization', async () => {
      MockInstance(TargetService, service => {
        const read = service.read;
        ngMocks.stubMember(
          service,
          'read',
          () => read() || 'fallback',
        );
      });
      const builder = MockBuilder().mock(TargetService);
      await builder;
      const initial = ngMocks.get(TargetService);
      expect(initial.read()).toBe('fallback');
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(TargetService)).toBe(initial);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(TargetService).read()).toBe('custom');
        expect(initial.read()).toBe('fallback');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('external temporary spy', () => {
    ngMocks.faster();

    it('keeps the module when a temporary spy is created outside a provider', async () => {
      let compilations = 0;
      const builder = MockBuilder()
        .mock('count', 0)
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      expect(ngMocks.get('count')).toBe(0);
      ngMocks.autoSpy(() => () => 'temporary');
      try {
        expect(MockService(TargetService).read()).toBe('temporary');
      } finally {
        ngMocks.autoSpy('reset');
      }
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get('count')).toBe(0);
      expect(compilations).toBe(1);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('precise service stub', () => {
    ngMocks.faster();

    it('applies a named stub to a precise service that does not expose its keys', async () => {
      const service = new Proxy(new TargetService(), {
        ownKeys: (): never => {
          throw new Error('Keys are private');
        },
      });
      MockInstance(TargetService, 'read', () => 'fixed');
      const builder = MockBuilder().mock(TargetService, service, {
        precise: true,
      });
      const compiled = await builder;
      // The module can be reused until the injector resolves the proxy.
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(ngMocks.get(TargetService) === service).toBe(true);
      expect(ngMocks.get(TargetService).read()).toBe('fixed');
      expect(console.warn).not.toHaveBeenCalled();

      // The cache cannot inspect the proxy, so the next run must rebuild with the same precise service.
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(false);
      expect(ngMocks.get(TargetService) === service).toBe(true);
      expect(ngMocks.get(TargetService).read()).toBe('fixed');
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
