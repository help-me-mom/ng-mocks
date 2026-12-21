import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { defer, Observable, of } from 'rxjs';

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

const API = new InjectionToken<Observable<TargetService>>('api');

class Client {
  public subscriptions = 0;
  public readonly api$: Observable<TargetService>;

  public constructor() {
    const service = MockService(TargetService);
    this.api$ = defer(() => {
      this.subscriptions += 1;
      return of(service);
    });
  }
}

const CLIENT = new InjectionToken<{ client: Client }>('client');

/**
 * An observable can retain a mock created by the previous spy factory.
 * Check that a factory change refreshes the mock without an extra subscription.
 */
describe('ngMocks.faster:observable', () => {
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => {
    MockInstance(API);
    MockInstance(CLIENT);
    ngMocks.autoSpy('reset');
  });

  describe('token emission', () => {
    ngMocks.faster();

    it('updates a mock emitted by a token callback after a spy factory change', async () => {
      MockInstance(API, () => of(MockService(TargetService)));
      const builder = MockBuilder().mock(API);
      const results: Array<string | undefined> = [];
      await builder;
      const initial = ngMocks.get(API);
      initial.subscribe(service => results.push(service.read()));
      expect(results).toEqual([undefined]);

      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(API)).toBe(initial);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        ngMocks
          .get(API)
          .subscribe(service => results.push(service.read()));
        expect(results).toEqual([undefined, 'custom']);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });

  describe('deferred client emission', () => {
    ngMocks.faster();

    it('updates a mock emitted by a nested client without subscribing during discovery', async () => {
      MockInstance(CLIENT, () => ({ client: new Client() }));
      const builder = MockBuilder().mock(CLIENT);
      const results: Array<string | undefined> = [];
      await builder;
      const initial = ngMocks.get(CLIENT).client;
      expect(initial.subscriptions).toBe(0);
      initial.api$.subscribe(service => results.push(service.read()));
      expect(results).toEqual([undefined]);

      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(CLIENT).client).toBe(initial);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();
      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        const current = ngMocks.get(CLIENT).client;
        expect(current.subscriptions).toBe(0);
        current.api$.subscribe(service =>
          results.push(service.read()),
        );
        expect(initial.subscriptions).toBe(1);
        expect(current.subscriptions).toBe(1);
        expect(results).toEqual([undefined, 'custom']);
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(fasterWarning);
    });
  });
});
