import { Component, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

const API = new InjectionToken<string>('api');
const MODE = new InjectionToken<string>('mode');

@Component({
  selector: 'shared-owner',
  template: 'original',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class Owner {}

/**
 * The runner resets TestBed between tests. A native change in beforeEach
 * must still extend the module compiled once in beforeAll.
 */
describe('ngMocks.faster:shared setup with a native override', () => {
  let compilations = 0;
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder()
      .provide({ provide: API, useValue: 'shared' })
      .provide({ provide: MODE, useValue: 'base' })
      .beforeCompileComponents(() => {
        compilations += 1;
      }),
  );
  beforeEach(() => {
    TestBed.overrideProvider(MODE, { useValue: 'current' });
  });

  it('overrides one token from the shared module', () => {
    expect(ngMocks.get(API)).toBe('shared');
    expect(ngMocks.get(MODE)).toBe('current');
  });

  it('keeps the shared provider for another override', () => {
    expect(ngMocks.get(API)).toBe('shared');
    expect(ngMocks.get(MODE)).toBe('current');
    expect(compilations).toBe(1);
  });
});

describe('ngMocks.faster:shared setup with a native registration', () => {
  let compilations = 0;
  let current = 0;
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder()
      .provide({ provide: API, useValue: 'shared' })
      .beforeCompileComponents(() => {
        compilations += 1;
      }),
  );
  beforeEach(() => {
    current += 1;
    TestBed.configureTestingModule({
      providers: [{ provide: MODE, useValue: String(current) }],
    });
    // View Engine needs a new module factory to see the additional provider.
    ngMocks.flushTestBed();
  });

  it('adds a provider to the shared module', () => {
    expect(ngMocks.get(API)).toBe('shared');
    expect(ngMocks.get(MODE)).toBe(String(current));
  });

  it('uses the current registration with the shared provider', () => {
    expect(ngMocks.get(API)).toBe('shared');
    expect(ngMocks.get(MODE)).toBe(String(current));
    expect(compilations).toBe(1);
  });
});

describe('ngMocks.faster:shared setup with a multi provider', () => {
  const tags = new InjectionToken<string[]>('tags');
  const tag = { provide: tags, multi: true, useValue: 'current' };
  let compilations = 0;
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder()
      .provide({ provide: API, useValue: 'shared' })
      .beforeCompileComponents(() => {
        compilations += 1;
      }),
  );
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [tag] });
    ngMocks.flushTestBed();
  });

  it('adds the current multi provider once', () => {
    expect(ngMocks.get(API)).toBe('shared');
    expect(ngMocks.get(tags)).toEqual(['current']);
  });

  it('leaves out the previous registration of the same provider', () => {
    expect(ngMocks.get(API)).toBe('shared');
    expect(ngMocks.get(tags)).toEqual(['current']);
    expect(compilations).toBe(1);
  });
});

describe('ngMocks.faster:one test overrides a shared provider', () => {
  let compilations = 0;
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder()
      .provide({ provide: API, useValue: 'shared' })
      .provide({ provide: MODE, useValue: 'base' })
      .beforeCompileComponents(() => {
        compilations += 1;
      }),
  );

  // Run in order. Only the first test supplies an override.
  it('uses the override in the current test', () => {
    TestBed.overrideProvider(MODE, { useValue: 'current' });
    expect(ngMocks.get(API)).toBe('shared');
    expect(ngMocks.get(MODE)).toBe('current');
  });

  it('uses the shared provider in the next test', () => {
    expect(ngMocks.get(API)).toBe('shared');
    expect(ngMocks.get(MODE)).toBe('base');
    expect(compilations).toBe(1);
  });
});

describe('ngMocks.faster:shared render factory', () => {
  const factory = MockRenderFactory(Owner);
  const state = new InjectionToken<object>('state');
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder(Owner)
      .provide({ provide: MODE, useValue: 'base' })
      .provide({ provide: state, useFactory: () => ({}), deps: [] }),
  );
  beforeAll(() => factory.configureTestBed());

  it('uses the factory with a local override', () => {
    TestBed.overrideProvider(MODE, { useValue: 'current' });
    expect(ngMocks.formatText(factory())).toBe('original');
    expect(ngMocks.get(MODE)).toBe('current');
  });

  it('keeps the factory installed before the next injection', () => {
    const instance = ngMocks.get(state);
    expect(ngMocks.formatText(factory())).toBe('original');
    expect(ngMocks.get(state)).toBe(instance);
    expect(ngMocks.get(MODE)).toBe('base');
  });
});

describe('ngMocks.faster:shared component override', () => {
  let compilations = 0;
  ngMocks.faster();

  beforeAll(() =>
    MockBuilder(Owner)
      .provide({ provide: MODE, useValue: 'base' })
      .beforeCompileComponents(bed => {
        compilations += 1;
        bed.overrideComponent(Owner, { set: { template: 'shared' } });
      }),
  );

  it('keeps the shared template with a local provider override', () => {
    TestBed.overrideProvider(MODE, { useValue: 'current' });
    expect(ngMocks.formatText(MockRender(Owner))).toBe('shared');
    expect(ngMocks.get(MODE)).toBe('current');
  });

  it('keeps the shared template after the local override expires', () => {
    expect(ngMocks.formatText(MockRender(Owner))).toBe('shared');
    expect(ngMocks.get(MODE)).toBe('base');
    expect(compilations).toBe(1);
  });
});
