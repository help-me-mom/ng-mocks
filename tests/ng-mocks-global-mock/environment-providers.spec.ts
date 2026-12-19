import {
  importProvidersFrom,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@NgModule({})
class TargetModule {}

@NgModule({ providers: [importProvidersFrom(TargetModule)] })
class HostModule {}

const LABEL = new InjectionToken<string>('label', {
  providedIn: TargetModule,
  factory: () => 'original',
});

describe('ng-mocks-global-mock:environment providers', () => {
  afterEach(() => ngMocks.globalWipe(LABEL));

  it('recognizes imported providers in a nested list', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    TestBed.configureTestingModule({
      providers: [[importProvidersFrom(TargetModule)]],
    });

    expect(TestBed.inject(LABEL)).toBe('mock');
  });

  it('recognizes a module registered through its environment providers', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    TestBed.configureTestingModule({
      providers: [importProvidersFrom(TargetModule)],
    });

    expect(TestBed.inject(LABEL)).toBe('mock');
  });

  it('recognizes imported providers passed to the builder', async () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    await MockBuilder().provide(importProvidersFrom(TargetModule));

    expect(TestBed.inject(LABEL)).toBe('mock');
  });

  it('recognizes providers imported into a module', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    TestBed.configureTestingModule({ imports: [HostModule] });

    expect(TestBed.inject(LABEL)).toBe('mock');
  });
});
