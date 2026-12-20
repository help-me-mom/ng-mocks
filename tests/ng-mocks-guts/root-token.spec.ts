import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@NgModule({})
class TargetModule {}

/**
 * Explicitly mocking a root token could still start its factory, even beside a kept module.
 * The tests check the factory call count with and without a configured default.
 * An explicit keep must still use the factory when a global mock exists.
 */
describe('ng-mocks-guts:root token', () => {
  it('mocks a root token without starting its factory', () => {
    let calls = 0;
    const token = new InjectionToken<string>('api', {
      providedIn: 'root',
      factory: () => {
        calls += 1;
        return 'original';
      },
    });
    ngMocks.defaultMock(token, () => 'mock');
    try {
      TestBed.configureTestingModule(ngMocks.guts(null, token));

      expect(ngMocks.get(token)).toBe('mock');
      expect(calls).toBe(0);
    } finally {
      ngMocks.defaultMock(token);
    }
  });

  it('mocks a root token beside a kept module without starting its factory', () => {
    let calls = 0;
    const token = new InjectionToken<string>('api', {
      providedIn: 'root',
      factory: () => {
        calls += 1;
        return 'original';
      },
    });
    ngMocks.defaultMock(token, () => 'mock');
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(TargetModule, token),
      );

      expect(ngMocks.get(token)).toBe('mock');
      expect(calls).toBe(0);
    } finally {
      ngMocks.defaultMock(token);
    }
  });

  it('preserves the token mock beside a kept module when the global choice agrees', () => {
    let calls = 0;
    const token = new InjectionToken<string>('api', {
      providedIn: 'root',
      factory: () => {
        calls += 1;
        return 'original';
      },
    });
    ngMocks.globalMock(token);
    ngMocks.defaultMock(token, () => 'mock');
    try {
      TestBed.configureTestingModule(
        ngMocks.guts(TargetModule, token),
      );

      expect(ngMocks.get(token)).toBe('mock');
      expect(calls).toBe(0);
    } finally {
      ngMocks.globalWipe(token);
    }
  });

  it('keeps the root factory when explicitly requested', () => {
    const token = new InjectionToken<string>('api', {
      providedIn: 'root',
      factory: () => 'original',
    });
    ngMocks.defaultMock(token, () => 'mock');
    try {
      TestBed.configureTestingModule(ngMocks.guts(token));

      expect(ngMocks.get(token)).toBe('original');
    } finally {
      ngMocks.defaultMock(token);
    }
  });

  it('keeps the root factory instead of a global mock', () => {
    const token = new InjectionToken<string>('api', {
      providedIn: 'root',
      factory: () => 'original',
    });
    ngMocks.globalMock(token);
    ngMocks.defaultMock(token, () => 'mock');
    try {
      TestBed.configureTestingModule(ngMocks.guts(token));
      expect(ngMocks.get(token)).toBe('original');
    } finally {
      ngMocks.globalWipe(token);
    }
  });

  it('uses the root token mock without a configured default', () => {
    let calls = 0;
    const token = new InjectionToken<string>('api', {
      providedIn: 'root',
      factory: () => {
        calls += 1;
        return 'original';
      },
    });

    TestBed.configureTestingModule(ngMocks.guts(null, token));
    expect(ngMocks.get(token)).toBeUndefined();
    expect(calls).toBe(0);
  });
});
