import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken<string>('override-only', {
  providedIn: 'root',
  factory: () => 'original',
});

/**
 * A native provider override can change TestBed without configuring a testing module.
 * Check that leaving the faster scope restores the original provider.
 */
describe('ngMocks.faster:override', () => {
  describe('override without configureTestingModule', () => {
    ngMocks.faster();

    it('uses the override inside the faster scope', () => {
      TestBed.overrideProvider(TOKEN, { useValue: 'override' });
      expect(ngMocks.get(TOKEN)).toBe('override');
    });
  });

  // Only the outer suite can observe the completed faster scope.
  afterAll(() => {
    try {
      expect(ngMocks.get(TOKEN)).toBe('original');
    } finally {
      TestBed.resetTestingModule();
    }
  });
});
