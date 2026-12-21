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

class Client {
  public service = new TargetService();

  public read(): string {
    return this.service.read();
  }
}

/**
 * A client can be mocked or stubbed before the builder creates a testing module.
 * Check whether its original spy is still in use after the factory changes.
 */
describe('ngMocks.faster:auto-spy:prebuilt clients', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('prebuilt client method', () => {
    ngMocks.faster();

    it('updates a generated method assigned to a prebuilt client', async () => {
      const client = new Client();
      client.service = MockService(TargetService);
      const token = new InjectionToken<{ client: Client }>('client');
      MockInstance(token, () => {
        client.read = MockService(TargetService).read;
        return { client };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token).client.read;
      expect(previous()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token).client.read).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(token).client;
        expect(current.read()).toBe('custom');
        expect(current.service.read()).toBeUndefined();
        expect(previous()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('prebuilt service mock', () => {
    ngMocks.faster();

    it('reuses a prebuilt mock without reading unrelated client fields', async () => {
      const client = new Client();
      client.service = MockService(TargetService);
      let reads = 0;
      const dependency = new Proxy(new TargetService(), {
        ownKeys: () => {
          reads += 1;
          return [];
        },
      });
      Object.defineProperty(client, 'dependency', {
        value: dependency,
      });
      Object.defineProperty(client, 'lazy', {
        get: () => {
          reads += 1;
          return MockService(TargetService);
        },
      });
      const token = new InjectionToken<{ client: Client }>('client');
      MockInstance(token, () => ({ client }));
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token);
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token)).toBe(previous);
        expect(previous.client.read()).toBeUndefined();
        expect(reads).toBe(0);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('prebuilt accessor', () => {
    ngMocks.faster();

    it('tracks a mock assigned to an accessor created before the first build', async () => {
      const client = new Client();
      ngMocks.stub(client, 'service', 'get');
      ngMocks.stub(client, 'service', 'set');
      const token = new InjectionToken<{ client: Client }>('client');
      MockInstance(token, () => {
        client.service = MockService(TargetService);
        return { client };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token).client.service;
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token).client.service).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).client.service.read()).toBe(
          'custom',
        );
        expect(previous.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('prebuilt nested mock', () => {
    ngMocks.faster();

    it('tracks a new spy on a nested mock created before the first build', async () => {
      const client = MockService(Client);
      expect(client.read()).toBeUndefined();
      const token = new InjectionToken<{ client: Client }>('client');
      MockInstance(token, () => {
        client.service = MockService(TargetService);
        return { client };
      });
      const builder = MockBuilder().mock(token);
      await builder;
      const previous = ngMocks.get(token).client.service;
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(token).client.service).toBe(previous);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).client.service.read()).toBe(
          'custom',
        );
        expect(previous.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
