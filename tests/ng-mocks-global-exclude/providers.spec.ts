import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockModule, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {
  public read(): string {
    return 'real';
  }
}

@NgModule({ providers: [TargetService] })
class TargetModule {}

const TOKEN = new InjectionToken<string>('token');
const wrapped = {
  ngModule: TargetModule,
  providers: [{ provide: TOKEN, useValue: 'supplied' }],
};

describe('ng-mocks-global-exclude:providers', () => {
  afterEach(() => {
    ngMocks.globalWipe(TargetService);
    ngMocks.globalWipe(TOKEN);
  });

  it('excludes a service in a direct module mock', () => {
    ngMocks.globalExclude(TargetService);
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    expect(() => ngMocks.get(TargetService)).toThrow();
  });

  it('updates a cached module and reuses the exclusion until wiped', () => {
    const initial = MockModule(TargetModule);
    TestBed.configureTestingModule({ imports: [initial] });
    expect(ngMocks.get(TargetService).read()).toBeUndefined();

    TestBed.resetTestingModule();
    ngMocks.globalExclude(TargetService);
    const excluded = MockModule(TargetModule);
    expect(excluded).not.toBe(initial);
    expect(MockModule(TargetModule)).toBe(excluded);
    TestBed.configureTestingModule({ imports: [excluded] });
    expect(() => ngMocks.get(TargetService)).toThrow();

    TestBed.resetTestingModule();
    ngMocks.globalWipe(TargetService);
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('honors an explicit keep of the excluded service', async () => {
    ngMocks.globalExclude(TargetService);
    await MockBuilder(null, TargetModule).keep(TargetService);

    expect(ngMocks.get(TargetService).read()).toBe('real');
  });

  it('excludes a provider from a kept ModuleWithProviders', async () => {
    ngMocks.globalExclude(TOKEN);
    await MockBuilder(wrapped);

    expect(() => ngMocks.get(TOKEN)).toThrow();
    expect(ngMocks.get(TargetService).read()).toBe('real');
  });

  it('excludes the token supplied to a direct module mock', () => {
    ngMocks.globalExclude(TOKEN);
    TestBed.configureTestingModule({
      imports: [MockModule(wrapped)],
    });

    expect(() => ngMocks.get(TOKEN)).toThrow();
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('applies a new exclusion to a reused builder', async () => {
    const builder = MockBuilder(wrapped);
    builder.build();
    ngMocks.globalExclude(TOKEN);
    await builder;

    expect(() => ngMocks.get(TOKEN)).toThrow();
  });
});
