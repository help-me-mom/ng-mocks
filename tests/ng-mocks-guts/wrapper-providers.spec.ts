import { Injectable, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

const MULTI = new InjectionToken<string[]>('multi');

@NgModule({})
class TargetModule {}

@Injectable()
class DependencyService {}

@NgModule({ providers: [DependencyService] })
class DependencyModule {}

describe('ng-mocks-guts:wrapper providers', () => {
  it('reads the module getter once when a wrapper is repeated', () => {
    let reads = 0;
    const wrapper = {
      get ngModule() {
        reads += 1;
        return TargetModule;
      },
      providers: [
        { provide: MULTI, multi: true, useValue: 'registered' },
      ],
    };

    const metadata = ngMocks.guts(MULTI, [wrapper, wrapper]);

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['registered', 'registered']);
  });

  it('keeps an excluded provider list lazy when a wrapper is repeated', () => {
    @NgModule({})
    class OtherModule {}
    let modules = 0;
    let reads = 0;
    const wrapper = {
      get ngModule() {
        modules += 1;
        return modules === 1 ? TargetModule : OtherModule;
      },
      get providers() {
        reads += 1;
        return [
          { provide: MULTI, multi: true, useValue: 'excluded' },
        ];
      },
    };

    const metadata = ngMocks.guts(
      MULTI,
      [wrapper, wrapper],
      TargetModule,
    );

    expect(modules).toBe(1);
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('reads a repeated wrapper once and registers both occurrences', () => {
    let reads = 0;
    const wrapper = {
      ngModule: TargetModule,
      get providers() {
        reads += 1;
        return [{ provide: MULTI, multi: true, useValue: 'kept' }];
      },
    };

    const metadata = ngMocks.guts(MULTI, [wrapper, wrapper]);

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['kept', 'kept']);
  });

  it('reads a repeated real wrapper once when TestBed also imports a mock', () => {
    let modules = 0;
    let reads = 0;
    const wrapper = {
      get ngModule() {
        modules += 1;
        return TargetModule;
      },
      get providers() {
        reads += 1;
        return [{ provide: MULTI, multi: true, useValue: 'kept' }];
      },
    };

    TestBed.configureTestingModule({
      imports: [wrapper, wrapper, MockModule(DependencyModule)],
    });

    expect(modules).toBe(1);
    expect(reads).toBe(1);
    expect(ngMocks.get(MULTI)).toEqual(['kept', 'kept']);
  });

  it('leaves wrapper providers unread when TestBed selects a later mock', () => {
    let reads = 0;
    const wrapper = {
      ngModule: DependencyModule,
      get providers() {
        reads += 1;
        return [{ provide: MULTI, multi: true, useValue: 'unused' }];
      },
    };

    TestBed.configureTestingModule({
      imports: [wrapper, MockModule(DependencyModule)],
    });

    expect(reads).toBe(0);
    expect(() => ngMocks.get(MULTI)).toThrow();
  });

  it('reuses the provider list when a mocked parent imports the wrapper', () => {
    let reads = 0;
    const wrapper = {
      ngModule: TargetModule,
      get providers() {
        reads += 1;
        return [{ provide: MULTI, multi: true, useValue: 'shared' }];
      },
    };
    @NgModule({ imports: [wrapper] })
    class ParentModule {}

    const metadata = ngMocks.guts(MULTI, [
      wrapper,
      { ngModule: ParentModule },
    ]);

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(MULTI)).toEqual(['shared', 'shared']);
  });

  it('reuses the provider list when checking a kept parent for a fallback', () => {
    @Injectable()
    class Service {}
    let reads = 0;
    const wrapper = {
      ngModule: TargetModule,
      get providers() {
        reads += 1;
        return [{ provide: MULTI, multi: true, useValue: 'shared' }];
      },
    };
    @NgModule({ imports: [wrapper] })
    class KeptParentModule {}

    const metadata = ngMocks.guts(
      [MULTI, KeptParentModule, Service],
      wrapper,
    );

    expect(reads).toBe(1);
    expect(metadata.providers).toEqual([Service]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });
});
