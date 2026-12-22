import { ResourceLoader } from '@angular/compiler';
import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const base = { get: (url: string) => Promise.resolve('base ' + url) };
const local = {
  get: (url: string) => Promise.resolve('local ' + url),
};

/**
 * TestBed keeps compiler providers outside the testing module's own providers.
 * Reuse an unchanged compiler and restore shared loaders after a local change.
 */
describe('ngMocks.faster:compiler providers', () => {
  ngMocks.faster();

  it('keeps the same compiler configuration on a cache hit', async () => {
    const builder = MockBuilder().beforeCompileComponents(bed => {
      bed.configureCompiler({
        providers: [{ provide: ResourceLoader, useValue: base }],
      });
    });
    const first = await builder;
    expect(ngMocks.get(ResourceLoader)).toBe(base);
    TestBed.resetTestingModule();

    expect((await builder) === first).toBe(true);
    expect(ngMocks.get(ResourceLoader)).toBe(base);
  });
});

describe('ngMocks.faster:changed compiler providers', () => {
  ngMocks.faster();

  it('drops a loader installed after compilation', async () => {
    const builder = MockBuilder().beforeCompileComponents(bed => {
      bed.configureCompiler({
        providers: [{ provide: ResourceLoader, useValue: base }],
      });
    });
    const first = await builder;
    TestBed.configureCompiler({
      providers: [{ provide: ResourceLoader, useValue: local }],
    });
    // View Engine needs a new module factory to see the additional provider.
    ngMocks.flushTestBed();
    expect(ngMocks.get(ResourceLoader)).toBe(local);
    TestBed.resetTestingModule();

    expect((await builder) === first).toBe(false);
    expect(ngMocks.get(ResourceLoader)).toBe(base);
  });
});

describe('ngMocks.faster:shared compiler providers', () => {
  ngMocks.faster();
  const mode = new InjectionToken<string>('mode');

  beforeAll(() => {
    TestBed.configureCompiler({
      providers: [{ provide: ResourceLoader, useValue: base }],
    });
    TestBed.configureTestingModule({
      providers: [{ provide: mode, useValue: 'base' }],
    });
  });

  it('retains the shared loader alongside a local override', () => {
    TestBed.overrideProvider(mode, { useValue: 'local' });
    expect(ngMocks.get(mode)).toBe('local');
    expect(ngMocks.get(ResourceLoader)).toBe(base);
  });

  it('restores the original loader and provider', () => {
    expect(ngMocks.get(mode)).toBe('base');
    expect(ngMocks.get(ResourceLoader)).toBe(base);
  });
});
