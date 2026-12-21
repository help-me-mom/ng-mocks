import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

/**
 * Explicitly mocking a token without a factory could bypass its configured default.
 * The tests check that ngMocks.guts supplies the default and respects an explicit TestBed value.
 */
describe('ng-mocks-guts:default token', () => {
  it('uses the configured default for an explicitly mocked token without a factory', () => {
    const token = new InjectionToken<string>('api');
    ngMocks.defaultMock(token, () => 'mock');
    try {
      TestBed.configureTestingModule(ngMocks.guts(null, token));
      expect(ngMocks.get(token)).toBe('mock');
    } finally {
      ngMocks.defaultMock(token);
    }
  });

  it('keeps an explicit TestBed value ahead of a default mock', () => {
    const token = new InjectionToken<string>('api');
    ngMocks.defaultMock(token, () => 'mock');
    try {
      TestBed.configureTestingModule({
        providers: [{ provide: token, useValue: 'configured' }],
      });
      TestBed.configureTestingModule(ngMocks.guts(null, token));
      expect(ngMocks.get(token)).toBe('configured');
    } finally {
      ngMocks.defaultMock(token);
    }
  });
});
