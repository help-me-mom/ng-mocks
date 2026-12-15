import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const THEME = new InjectionToken<string>('theme');

describe('ng-mocks-find-instance-token:without a fixture', () => {
  let calls: number;

  beforeEach(() => {
    calls = 0;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: THEME,
          useFactory: () => {
            calls += 1;
            return 'dark';
          },
        },
      ],
    });
  });

  it('returns the fallback for a CSS scope without injecting the module provider', () => {
    expect(ngMocks.findInstance('div', THEME, 'light')).toBe('light');
    expect(calls).toBe(0);

    expect(ngMocks.findInstance(THEME, 'light')).toBe('dark');
    expect(calls).toBe(1);
  });

  it('returns no matches for an attribute scope without injecting the module provider', () => {
    expect(ngMocks.findInstances(['theme'], THEME)).toEqual([]);
    expect(calls).toBe(0);

    expect(ngMocks.findInstances(THEME)).toEqual(['dark']);
    expect(calls).toBe(1);
  });

  it('keeps an explicit undefined scope separate from an omitted scope', () => {
    expect(
      ngMocks.findInstance(undefined, THEME, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(undefined, THEME)).toEqual([]);
    expect(calls).toBe(0);
  });
});
