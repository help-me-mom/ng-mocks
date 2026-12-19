import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockModule, ngMocks } from 'ng-mocks';

const SOURCE = new InjectionToken<string>('source');
const PUBLIC_URL = new InjectionToken<string>('public-url');

@NgModule({
  providers: [
    { provide: SOURCE, useValue: 'production' },
    { provide: PUBLIC_URL, useExisting: SOURCE },
  ],
})
class UrlModule {}

@NgModule({ imports: [UrlModule] })
class EntryModule {}

describe('ng-mocks-global-mock:alias', () => {
  beforeEach(() => {
    ngMocks.globalMock(PUBLIC_URL);
    ngMocks.defaultMock(PUBLIC_URL, () => 'mock');
  });
  afterEach(() => {
    ngMocks.globalWipe(PUBLIC_URL);
    ngMocks.globalWipe(UrlModule);
  });

  it('mocks the alias in a globally kept module without changing its target', () => {
    ngMocks.globalKeep(UrlModule);
    TestBed.configureTestingModule({
      imports: [MockModule(EntryModule)],
    });
    expect(ngMocks.get(PUBLIC_URL)).toBe('mock');
    expect(ngMocks.get(SOURCE)).toBe('production');
  });

  it('mocks the alias when extracting declarations and keeping its target', () => {
    TestBed.configureTestingModule(ngMocks.guts(SOURCE, UrlModule));
    expect(ngMocks.get(PUBLIC_URL)).toBe('mock');
    expect(ngMocks.get(SOURCE)).toBe('production');
  });

  it('mocks the alias in a module kept by the builder', async () => {
    await MockBuilder(UrlModule);
    expect(ngMocks.get(PUBLIC_URL)).toBe('mock');
    expect(ngMocks.get(SOURCE)).toBe('production');
  });

  it('retains the original alias for a local keep', async () => {
    await MockBuilder(UrlModule).keep(PUBLIC_URL);
    expect(ngMocks.get(PUBLIC_URL)).toBe('production');
    expect(ngMocks.get(SOURCE)).toBe('production');
  });
});
