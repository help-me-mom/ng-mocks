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
  public read(): string {
    return 'original';
  }
}

class Client {
  readonly #service = MockService(TargetService);
  public label = 'real';

  public getClient() {
    return this.#service;
  }
}

const CLIENT = new InjectionToken<Client>('client');
const API = new InjectionToken<{ client: Client }>('api');

/**
 * A client can keep a generated service in a private field.
 * Check that a factory change invalidates the cached client even through a nested provider.
 */
describe('ngMocks.faster:private client', () => {
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => {
    MockInstance(CLIENT);
    MockInstance(API);
    ngMocks.autoSpy('reset');
  });

  describe('private service field', () => {
    ngMocks.faster();

    it('refreshes a generated mock held in a private field of the returned client', async () => {
      MockInstance(CLIENT, () => new Client());
      const builder = MockBuilder().mock(CLIENT);
      await builder;
      const previous = ngMocks.get(CLIENT).getClient();
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(CLIENT).getClient()).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(CLIENT).getClient().read()).toBe('custom');
        expect(previous.read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('public label stub', () => {
    ngMocks.faster();

    it('refreshes a private mock when an unrelated public field is stubbed', async () => {
      MockInstance(CLIENT, () =>
        ngMocks.stub(new Client(), { label: 'stub' }),
      );
      const builder = MockBuilder().mock(CLIENT);
      await builder;
      const previous = ngMocks.get(CLIENT);
      expect(previous.label).toBe('stub');
      expect(previous.getClient().read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(CLIENT)).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(CLIENT);
        expect(current.label).toBe('stub');
        expect(current.getClient().read()).toBe('custom');
        expect(previous.getClient().read()).toBeUndefined();
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('nested private client', () => {
    ngMocks.faster();

    it('refreshes a private mock on the client returned as a member', async () => {
      MockInstance(API, () => ({ client: new Client() }));
      const builder = MockBuilder().mock(API);
      await builder;
      const previous = ngMocks.get(API).client.getClient();
      expect(previous.read()).toBeUndefined();
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(API).client.getClient()).toBe(previous);

      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(API).client.getClient().read()).toBe(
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
