import { forwardRef, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const FIRST = new InjectionToken<string>('first');
const SECOND = new InjectionToken<string>('second');

/**
 * Matching provider values could hide a new factory receiver or a different getter.
 * Check that a replacement uses its own receiver without reading old getters or forward references.
 * Reuse equivalent class providers and refresh a factory when its receiver's prototype changes.
 */
describe('MockBuilder:recipe reuse', () => {
  afterEach(ngMocks.reset);

  it('preserves the receiver when only the factory recipe identity changes', async () => {
    const first = {
      provide: FIRST,
      useFactory(): string {
        return this === first ? 'first' : 'current';
      },
    };
    const current = { ...first };
    TestBed.configureTestingModule({ providers: [current] });
    const expected = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    MockBuilder().provide(first).build();
    await MockBuilder().provide(current);
    expect(ngMocks.get(FIRST)).toBe(expected);
  });

  it('does not read a previous value getter when a new recipe supplies the same value', async () => {
    let reads = 0;
    const first = {
      provide: FIRST,
      get useValue() {
        reads += 1;
        return 'value';
      },
    };
    MockBuilder().provide(first).build();
    const initial = reads;

    await MockBuilder().provide({
      provide: FIRST,
      useValue: 'value',
    });
    expect(ngMocks.get(FIRST)).toBe('value');
    expect(reads).toBe(initial);
  });

  it('retains the current value getter when its first result matches a cached value', () => {
    MockBuilder()
      .provide({ provide: FIRST, useValue: 'initial' })
      .build();
    let value = 'initial';
    const current = {
      provide: forwardRef(() => FIRST),
      get useValue() {
        return value;
      },
    };
    const metadata = MockBuilder().provide(current).build();

    value = 'current';
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(FIRST)).toBe('current');
  });

  it('reuses equivalent class recipes with plain dependencies', () => {
    class Service {}
    const first = MockBuilder()
      .provide({ provide: FIRST, useClass: Service, deps: [SECOND] })
      .build();
    const second = MockBuilder()
      .provide({ provide: FIRST, useClass: Service, deps: [SECOND] })
      .build();

    expect(second.providers![0]).toBe(first.providers![0]);
  });

  it('does not read the previous dependency getter when replacing a class recipe', () => {
    class Service {}
    let reads = 0;
    const deps = [SECOND];
    Object.defineProperty(deps, 0, {
      get: () => {
        reads += 1;
        return SECOND;
      },
    });
    MockBuilder()
      .provide({ provide: FIRST, useClass: Service, deps })
      .build();
    const initial = reads;

    const current = {
      provide: FIRST,
      useClass: Service,
      deps: [SECOND],
    };
    const metadata = MockBuilder().provide(current).build();
    expect(metadata.providers!.indexOf(current)).not.toBe(-1);
    expect(reads).toBe(initial);
  });

  it('leaves a replaced alias forward reference idle', () => {
    let reads = 0;
    const first = {
      provide: FIRST,
      useExisting: forwardRef(() => {
        reads += 1;
        return SECOND;
      }),
    };
    MockBuilder().provide(first).build();
    const initial = reads;

    const current = { provide: FIRST, useExisting: SECOND };
    const metadata = MockBuilder().provide(current).build();
    expect(metadata.providers!.indexOf(current)).not.toBe(-1);
    expect(reads).toBe(initial);
  });

  it('scans a forwarded recipe only once when its original owner stays the same', () => {
    let reads = 0;
    const deps = [SECOND];
    Object.defineProperty(deps, 0, {
      get: () => {
        reads += 1;
        return SECOND;
      },
    });
    const builder = MockBuilder().provide({
      provide: forwardRef(() => FIRST),
      useFactory: (value: string) => value,
      deps,
    });
    const first = builder.build();
    reads = 0;

    const second = builder.build();
    // Formatting either provider can read the dependency getter again.
    expect(second.providers![0] === first.providers![0]).toBe(true);
    expect(reads).toBe(1);
  });
});

describe('MockBuilder:faster recipe reuse', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a factory after replacing its receiver prototype', async () => {
    const recipe = {
      provide: FIRST,
      useFactory(): string {
        return this ? Object.getPrototypeOf(this).label : 'unbound';
      },
    };
    Object.setPrototypeOf(recipe, { label: 'initial' });
    const builder = MockBuilder().provide(recipe);
    const compiled = await builder;
    const initial = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    expect((await builder) === compiled).toBe(true);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    Object.setPrototypeOf(recipe, { label: 'current' });
    expect((await builder) === compiled).toBe(false);
    expect(ngMocks.get(FIRST)).toBe(
      initial === 'initial' ? 'current' : 'unbound',
    );
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      'ngMocks.faster has zero effect due to changes in testing module between runs',
    );
  });
});
