import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const mode = new InjectionToken<string>('mode');

/**
 * A test can compile a temporary replacement for a shared module.
 * A subsequent direct read must see only the setup installed by beforeAll, if any.
 */
describe('ngMocks.faster:temporary builder', () => {
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder().provide({ provide: mode, useValue: 'shared' }),
  );

  it('replaces the shared module for the current test', async () => {
    expect(ngMocks.get(mode)).toBe('shared');
    TestBed.resetTestingModule();
    await MockBuilder().provide({ provide: mode, useValue: 'local' });
    expect(ngMocks.get(mode)).toBe('local');
  });

  it('returns to the shared provider without requiring an additional build', () => {
    expect(ngMocks.get(mode)).toBe('shared');
  });
});

describe('ngMocks.faster:local builder without shared setup', () => {
  ngMocks.faster();

  it('uses the local provider', async () => {
    await MockBuilder().provide({ provide: mode, useValue: 'local' });
    expect(ngMocks.get(mode)).toBe('local');
  });

  it('discards the provider before a direct lookup in the next test', () => {
    expect(ngMocks.findInstance(mode, undefined)).toBeUndefined();
  });
});
