import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockService, ngMocks } from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

@NgModule({})
class ValueModule {}

/**
 * A cached mock can retain the old shape of its service prototype.
 * Check new inherited methods and updated aliases after stubbing, including
 * implementations reached through a provider factory.
 */
describe('ngMocks.faster:inherited methods:added inherited method', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('mocks an inherited method added after the first injection', async () => {
    const base: { refresh?: () => string } = {};
    const source: typeof base = Object.create(base);
    const api = new InjectionToken<typeof source>('api');
    const builder = MockBuilder().mock({
      ngModule: ValueModule,
      providers: [{ provide: api, useValue: source }],
    });
    await builder;
    const previous = ngMocks.get(api);
    expect(previous.refresh).toBeUndefined();
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(api)).toBe(previous);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    ngMocks.stubMember(base, 'refresh', () => 'real');
    await builder;
    const current = ngMocks.get(api);
    expect(current).not.toBe(previous);
    expect(current.refresh!()).toBeUndefined();
    expect(source.refresh!()).toBe('real');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:inherited methods:inherited instance aliases', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates inherited aliases of a mocked class instance', async () => {
    class BaseService {
      public read() {
        return 'original';
      }

      public refresh() {
        return 'refresh';
      }
    }

    class Service extends BaseService {}
    const source = new Service();
    const api = new InjectionToken<Service>('api');
    const builder = MockBuilder().mock({
      ngModule: ValueModule,
      providers: [{ provide: api, useValue: source }],
    });
    await builder;
    const previous = ngMocks.get(api);
    expect(previous.refresh).not.toBe(previous.read);
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(api)).toBe(previous);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    ngMocks.stubMember(
      BaseService.prototype,
      'refresh',
      BaseService.prototype.read,
    );
    await builder;
    const current = ngMocks.get(api);
    expect(current.refresh).toBe(current.read);
    expect(current.refresh()).toBeUndefined();
    expect(previous.refresh).not.toBe(previous.read);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:inherited methods:injectable prototype stub', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes aliases on an injectable class after a prototype stub', async () => {
    @Injectable()
    class Service {
      public read() {
        return 'original';
      }

      public refresh() {
        return 'refresh';
      }
    }

    const builder = MockBuilder().mock(Service);
    await builder;
    const previous = ngMocks.get(Service);
    expect(previous.refresh).not.toBe(previous.read);
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(Service)).toBe(previous);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    ngMocks.stubMember(
      Service.prototype,
      'refresh',
      Service.prototype.read,
    );
    await builder;
    const current = ngMocks.get(Service);
    expect(current.refresh).toBe(current.read);
    expect(current.refresh()).toBeUndefined();
    expect(previous.refresh).not.toBe(previous.read);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:inherited methods:aliased implementation', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes an implementation reached through an alias', async () => {
    @Injectable()
    class Service {
      public read() {
        return 'original';
      }

      public refresh() {
        return 'refresh';
      }
    }

    const api = new InjectionToken<Service>('alias');
    const builder = MockBuilder().mock({
      ngModule: ValueModule,
      providers: [Service, { provide: api, useExisting: Service }],
    });
    await builder;
    const previous = ngMocks.get(api);
    expect(previous.refresh).not.toBe(previous.read);
    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(api)).toBe(previous);

    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    ngMocks.stubMember(
      Service.prototype,
      'refresh',
      Service.prototype.read,
    );
    await builder;
    const current = ngMocks.get(api);
    expect(current.refresh).toBe(current.read);
    expect(current.refresh()).toBeUndefined();
    expect(previous.refresh).not.toBe(previous.read);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:inherited methods:factory inheritance', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('updates a factory mock when its service inherits a new method', async () => {
    const base: { refresh?: () => string } = {};
    const source: typeof base = Object.create(base);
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
    ngMocks.stubMember(base, 'refresh', () => 'real');
    await builder;
    const current = ngMocks.get(api);
    expect(current).not.toBe(previous);
    expect(current.refresh!()).toBeUndefined();
    expect(source.refresh!()).toBe('real');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});
