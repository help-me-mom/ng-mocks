import { InjectionToken, Injector } from '@angular/core';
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

class Client {
  public service = new TargetService();

  public read(): string {
    return this.service.read();
  }
}

/**
 * A service can retain a generated spy on a nested instance.
 * Check copied and assigned methods without touching unrelated injector providers.
 */
describe('ngMocks.faster:auto-spy:instances', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('nested method stub', () => {
    ngMocks.faster();

    it('updates a method stub on a nested service instance', async () => {
      const token = new InjectionToken<{ service: TargetService }>(
        'service',
      );
      MockInstance(token, () => {
        const service = new TargetService();
        ngMocks.stub(service, 'read');
        return { service };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.service.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).service.read()).toBe('custom');
        expect(previous.service.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('nested instance getter', () => {
    ngMocks.faster();

    it('updates a generated getter installed on a nested instance', async () => {
      const token = new InjectionToken<{ service: TargetService }>(
        'service',
      );
      MockInstance(token, () => {
        const service = new TargetService();
        ngMocks.stubMember(
          service,
          'label',
          MockService(TargetService).read,
          'get',
        );
        return { service };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.service.label).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === previous).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      let reads = 0;
      ngMocks.autoSpy(() => () => {
        reads += 1;
        return 'custom';
      });
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(reads).toBe(0);
        expect(current.service.read()).toBe('custom');
        expect(reads).toBe(1);
        expect(previous.service.label).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('copied service method', () => {
    ngMocks.faster();

    it('updates a method copied to a nested service instance', async () => {
      const token = new InjectionToken<{ service: TargetService }>(
        'service',
      );
      MockInstance(token, () => ({
        service: ngMocks.stub(new TargetService(), {
          read: MockService(TargetService).read,
        }),
      }));
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.service.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).service.read()).toBe('custom');
        expect(previous.service.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('stubbed client property', () => {
    ngMocks.faster();

    it('updates a mock assigned as a property of a nested instance', async () => {
      const token = new InjectionToken<{ client: Client }>('client');
      MockInstance(token, () => {
        const client = new Client();
        ngMocks.stubMember(
          client,
          'service',
          MockService(TargetService),
        );
        return { client };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.client.service.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).client.service.read()).toBe(
          'custom',
        );
        expect(previous.client.service.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('direct service assignment', () => {
    ngMocks.faster();

    it('updates a mock assigned directly to a nested service instance', async () => {
      const token = new InjectionToken<{ client: Client }>('client');
      MockInstance(token, () => {
        const client = new Client();
        // The callback can assign a mock without stubbing the client itself.
        client.service = MockService(TargetService);
        return { client };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      expect(previous.client.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token)).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).client.read()).toBe('custom');
        expect(previous.client.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('retained injector', () => {
    ngMocks.faster();

    it('leaves other providers alone when a callback retains its injector', async () => {
      const token = new InjectionToken<{ injector?: Injector }>(
        'target',
      );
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
      MockInstance(token, (_instance, injector) => ({ injector }));
      const builder = MockBuilder()
        .mock(token)
        .provide({ provide: other, useFactory: () => unrelated });
      await builder;

      expect(ngMocks.get(other) === unrelated).toBe(true);
      reads = 0;
      const current = ngMocks.get(token);
      expect(reads).toBe(0);
      expect(current.injector!.get(other) === unrelated).toBe(true);
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token) === current).toBe(true);
      expect(reads).toBe(0);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('explicit callback replacement', () => {
    ngMocks.faster();

    it('reuses an instance when an explicit callback replaces the generated stub', async () => {
      const token = new InjectionToken<{ service: TargetService }>(
        'service',
      );
      MockInstance(token, () => {
        const service = new TargetService();
        ngMocks.stub(service, 'read');
        ngMocks.stubMember(service, 'read', () => 'configured');
        return { service };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(token);
        expect(current).toBe(previous);
        expect(current.service.read()).toBe('configured');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });
});
