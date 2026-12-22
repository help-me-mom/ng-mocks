import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { IMockBuilderResult, MockBuilder, ngMocks } from 'ng-mocks';

const API = new InjectionToken<string>('api');
const MODE = new InjectionToken<string>('mode');

/**
 * A nested faster suite can extend the outer module or create its own.
 * Providers and overrides must expire before a sibling injects anything in beforeAll.
 */
describe('ngMocks.faster:nested shared override', () => {
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder().provide({ provide: MODE, useValue: 'base' }),
  );

  describe('inner test group', () => {
    ngMocks.faster();

    it('can override a shared provider locally', () => {
      TestBed.overrideProvider(MODE, { useValue: 'current' });
      expect(ngMocks.get(MODE)).toBe('current');
    });

    it('restores the outer provider in the next test', () => {
      expect(ngMocks.get(MODE)).toBe('base');
    });
  });
});

describe('ngMocks.faster:sibling provider groups', () => {
  const tags = new InjectionToken<string[]>('tags');
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder()
      .provide({ provide: API, useValue: 'shared' })
      .provide({ provide: MODE, useValue: 'base' }),
  );

  describe('left group', () => {
    ngMocks.faster();

    beforeAll(() => {
      TestBed.configureTestingModule({
        providers: [{ provide: tags, multi: true, useValue: 'left' }],
      });
      TestBed.overrideProvider(MODE, { useValue: 'left' });
      // View Engine already compiled the parent before the group added its provider.
      ngMocks.flushTestBed();
    });

    it('adds its own provider and override', () => {
      expect(ngMocks.get(API)).toBe('shared');
      expect(ngMocks.get(tags)).toEqual(['left']);
      expect(ngMocks.get(MODE)).toBe('left');
    });
  });

  describe('right group', () => {
    ngMocks.faster();

    beforeAll(() => {
      TestBed.configureTestingModule({
        providers: [
          { provide: tags, multi: true, useValue: 'right' },
        ],
      });
      ngMocks.flushTestBed();
    });

    it('uses only its own provider and the original defaults', () => {
      expect(ngMocks.get(API)).toBe('shared');
      expect(ngMocks.get(tags)).toEqual(['right']);
      expect(ngMocks.get(MODE)).toBe('base');
    });
  });

  describe('inherited setup', () => {
    let registered: string[] | undefined;

    beforeAll(() => {
      registered = ngMocks.findInstance(tags, undefined);
    });

    it('can inject before the first test without seeing a previous group', () => {
      expect(registered).toBeUndefined();
      expect(ngMocks.get(API)).toBe('shared');
    });
  });
});

describe('ngMocks.faster:child module', () => {
  ngMocks.faster();

  describe('local setup', () => {
    ngMocks.faster();

    beforeAll(() => {
      TestBed.configureTestingModule({
        providers: [{ provide: MODE, useValue: 'local' }],
      });
    });

    it('can own the first module in a nested suite', () => {
      expect(ngMocks.get(MODE)).toBe('local');
    });
  });

  describe('independent setup', () => {
    let mode: string | undefined;

    beforeAll(() => {
      mode = ngMocks.findInstance(MODE, undefined);
    });

    it('does not inherit a local module from another suite', () => {
      expect(mode).toBeUndefined();
    });
  });
});

describe('ngMocks.faster:per-test child module with a shared provider', () => {
  ngMocks.faster();

  beforeAll(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: API, useValue: 'shared' }],
    });
  });

  describe('per-test setup', () => {
    const builds: IMockBuilderResult[] = [];
    ngMocks.faster();

    beforeEach(async () => {
      builds.push(
        await MockBuilder().provide({
          provide: MODE,
          useValue: 'local',
        }),
      );
    });

    it('can extend the shared module with a local provider', () => {
      expect(ngMocks.get(API)).toBe('shared');
      expect(ngMocks.get(MODE)).toBe('local');
    });

    it('reuses the compiled child module for the next test', () => {
      expect(builds[1] === builds[0]).toBe(true);
      expect(ngMocks.get(API)).toBe('shared');
      expect(ngMocks.get(MODE)).toBe('local');
    });
  });

  describe('independent setup', () => {
    let mode: string | undefined;

    beforeAll(() => {
      mode = ngMocks.findInstance(MODE, undefined);
    });

    it('inherits only the shared provider', () => {
      expect(mode).toBeUndefined();
      expect(ngMocks.get(API)).toBe('shared');
    });
  });
});

describe('ngMocks.faster:per-test child module', () => {
  ngMocks.faster();

  describe('per-test setup', () => {
    ngMocks.faster();

    beforeEach(() =>
      MockBuilder().provide({ provide: MODE, useValue: 'local' }),
    );

    it('can create the first module in beforeEach', () => {
      expect(ngMocks.get(MODE)).toBe('local');
    });
  });

  describe('independent setup', () => {
    let mode: string | undefined;

    beforeAll(() => {
      mode = ngMocks.findInstance(MODE, undefined);
    });

    it('starts without the previous test provider', () => {
      expect(mode).toBeUndefined();
    });
  });
});
