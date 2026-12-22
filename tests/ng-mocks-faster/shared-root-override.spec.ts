import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken<string>('mode', {
  providedIn: 'root',
  factory: () => 'original',
});

/**
 * An override of a root provider can be the entire shared setup.
 * The runner resets TestBed without a prior configureTestingModule call.
 */
describe('ngMocks.faster:shared root override', () => {
  ngMocks.faster();

  beforeAll(() => {
    TestBed.overrideProvider(TOKEN, { useValue: 'shared' });
  });

  it('uses the override from beforeAll', () => {
    expect(ngMocks.get(TOKEN)).toBe('shared');
  });

  it('keeps the override after the runner resets TestBed', () => {
    expect(ngMocks.get(TOKEN)).toBe('shared');
  });
});

describe('ngMocks.faster:reset before reading a shared override', () => {
  ngMocks.faster();

  beforeAll(() => {
    TestBed.overrideProvider(TOKEN, { useValue: 'shared' });
  });

  it('discards only the local override before the first lookup', () => {
    TestBed.overrideProvider(TOKEN, { useValue: 'local' });
    TestBed.resetTestingModule();
    expect(ngMocks.get(TOKEN)).toBe('shared');
  });
});

describe('ngMocks.faster:reset after a direct lookup', () => {
  ngMocks.faster();

  it('allows a new override when the first injection created the module', () => {
    expect(ngMocks.get(TOKEN)).toBe('original');
    TestBed.resetTestingModule();

    TestBed.overrideProvider(TOKEN, { useValue: 'next' });
    expect(ngMocks.get(TOKEN)).toBe('next');
  });
});

describe('ngMocks.faster:override after reading the shared builder', () => {
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder().provide({ provide: TOKEN, useValue: 'base' }),
  );

  it('accepts a new override after the shared injector was reset', () => {
    expect(ngMocks.get(TOKEN)).toBe('base');
    TestBed.resetTestingModule();

    TestBed.overrideProvider(TOKEN, { useValue: 'next' });
    expect(ngMocks.get(TOKEN)).toBe('next');
  });

  it('keeps the original registration for later tests', () => {
    expect(ngMocks.get(TOKEN)).toBe('base');
  });
});

describe('ngMocks.faster:shared root override before repeated builds', () => {
  ngMocks.faster();

  beforeAll(() => {
    TestBed.overrideProvider(TOKEN, { useValue: 'shared' });
  });
  beforeEach(() => MockBuilder());

  it('uses the override with a builder', () => {
    expect(ngMocks.get(TOKEN)).toBe('shared');
  });

  it('keeps the override with the same builder setup', () => {
    expect(ngMocks.get(TOKEN)).toBe('shared');
  });
});

describe('ngMocks.faster:shared root override during a rebuild', () => {
  const item = new InjectionToken<string>('item');
  ngMocks.faster();

  beforeAll(() => {
    TestBed.overrideProvider(TOKEN, { useValue: 'shared' });
  });

  it('keeps the override when a changed registration requires a new module', async () => {
    const first = await MockBuilder().provide({
      provide: item,
      useValue: 'first',
    });
    expect(ngMocks.get(TOKEN)).toBe('shared');
    expect(ngMocks.get(item)).toBe('first');

    // The change must invalidate the cached module and leave the shared override in place.
    TestBed.resetTestingModule();
    const second = await MockBuilder().provide({
      provide: item,
      useValue: 'second',
    });
    expect(second === first).toBe(false);
    expect(ngMocks.get(TOKEN)).toBe('shared');
    expect(ngMocks.get(item)).toBe('second');
  });

  it('removes local additions before the next direct lookup', () => {
    expect(ngMocks.get(TOKEN)).toBe('shared');
    expect(ngMocks.findInstance(item, undefined)).toBeUndefined();
  });
});
