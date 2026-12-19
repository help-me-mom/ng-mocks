import { HTTP_INTERCEPTORS } from '@angular/common/http';
import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  NG_MOCKS_INTERCEPTORS,
  ngMocks,
} from 'ng-mocks';

const LABEL = new InjectionToken<string>('HTTP_INTERCEPTORS');

@NgModule({
  providers: [
    { provide: LABEL, useValue: 'application' },
    { provide: HTTP_INTERCEPTORS, useValue: {}, multi: true },
  ],
})
class TargetModule {}

describe('ng-mocks-global-exclude:interceptor token', () => {
  afterEach(() => ngMocks.globalWipe(NG_MOCKS_INTERCEPTORS));

  it('keeps an application token with the same description', async () => {
    await MockBuilder()
      .keep(TargetModule)
      .exclude(NG_MOCKS_INTERCEPTORS);

    expect(ngMocks.get(LABEL)).toBe('application');
    expect(() => ngMocks.get(HTTP_INTERCEPTORS)).toThrow();
  });

  it('mocks the application token during a global interceptor exclusion', () => {
    ngMocks.globalExclude(NG_MOCKS_INTERCEPTORS);
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    expect(ngMocks.get(LABEL)).toBe('');
    expect(() => ngMocks.get(HTTP_INTERCEPTORS)).toThrow();
  });
});
