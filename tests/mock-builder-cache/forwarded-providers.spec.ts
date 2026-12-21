import {
  FactoryProvider,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

const FIRST = new InjectionToken<string>('first');
const SECOND = new InjectionToken<string>('second');

class BareService {}

/**
 * MockBuilder.provide could resolve a class too early or retain a token from a previous build.
 * Resolve shared references once per build and check registration order, exclusions and overrides.
 * Preserve factory receivers, dependencies and the identity of repeated multi providers.
 * With ngMocks.faster, reuse unchanged factories and refresh them when their configuration changes.
 */
describe('MockBuilder:forwarded providers', () => {
  afterEach(ngMocks.reset);

  it('waits for the class before resolving a bare provider', async () => {
    const builder = MockBuilder().provide(
      forwardRef(() => LateService),
    );
    class LateService {
      public value = 'real';
    }
    await builder;

    expect(ngMocks.get(LateService).value).toBe('real');
  });

  it('waits for a provider token declared after the recipe', async () => {
    const builder = MockBuilder().provide({
      provide: forwardRef(() => late),
      useValue: 'supplied',
    });
    const late = new InjectionToken<string>('late');
    await builder;

    expect(ngMocks.get(late)).toBe('supplied');
  });

  it('uses the current recipe after a prior build', async () => {
    let current = { provide: FIRST, useValue: 'initial' };
    const builder = MockBuilder().provide(forwardRef(() => current));
    builder.build();
    current = { provide: FIRST, useValue: 'updated' };
    await builder;

    expect(ngMocks.get(FIRST)).toBe('updated');
  });

  it('resolves a forwarded recipe and token once for each build', () => {
    let reads = 0;
    let tokens = 0;
    const token = forwardRef(() => {
      tokens += 1;
      return FIRST;
    });
    const builder = MockBuilder().provide(
      forwardRef(() => {
        reads += 1;
        return { provide: token, useValue: 'current' };
      }),
    );
    expect(reads).toBe(0);
    expect(tokens).toBe(0);

    builder.build();
    expect(reads).toBe(1);
    expect(tokens).toBe(1);
    builder.build();
    expect(reads).toBe(2);
    expect(tokens).toBe(2);
  });

  it('resolves a token shared by different recipes once per build', () => {
    let reads = 0;
    let current = FIRST;
    const token = forwardRef(() => {
      reads += 1;
      return current;
    });
    const builder = MockBuilder()
      .provide({ provide: token, useValue: 'initial' })
      .provide({ provide: token, useValue: 'updated' });

    builder.build();
    expect(reads).toBe(1);
    current = SECOND;
    const metadata = builder.build();
    expect(reads).toBe(2);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(SECOND)).toBe('updated');
    expect(() => ngMocks.get(FIRST)).toThrow();
  });

  it('uses the bare class when it follows a recipe with the same forwarded token', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return BareService;
    });
    const supplied = new BareService();
    const metadata = MockBuilder()
      .provide({ provide: token, useValue: supplied })
      .provide(token)
      .build();

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(BareService) instanceof BareService).toBe(
      true,
    );
    expect(ngMocks.get(BareService)).not.toBe(supplied);
  });

  it('uses the recipe when it follows a bare class with the same forwarded token', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return BareService;
    });
    const supplied = new BareService();
    const metadata = MockBuilder()
      .provide(token)
      .provide({ provide: token, useValue: supplied })
      .build();

    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(BareService)).toBe(supplied);
  });

  it('resolves a token shared by different direct and kept module recipes once', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return FIRST;
    });
    @NgModule({ providers: [{ provide: token, useValue: 'module' }] })
    class KeptTokenModule {}

    const metadata = MockBuilder(KeptTokenModule)
      .provide({ provide: token, useValue: 'direct' })
      .build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(FIRST)).toBe('direct');
  });

  it('preserves both registrations when a forwarded token changes', async () => {
    let current = FIRST;
    const builder = MockBuilder().provide({
      provide: forwardRef(() => current),
      useValue: 'forwarded',
    });
    builder.build();
    current = SECOND;
    await builder.provide({ provide: FIRST, useValue: 'direct' });

    expect(ngMocks.get(FIRST)).toBe('direct');
    expect(ngMocks.get(SECOND)).toBe('forwarded');
  });

  it('applies a later exclusion to the current token', async () => {
    let current = FIRST;
    const builder = MockBuilder().provide({
      provide: forwardRef(() => current),
      useValue: 'forwarded',
    });
    builder.build();
    current = SECOND;
    await builder.exclude(SECOND);

    expect(() => ngMocks.get(SECOND)).toThrow();
    expect(() => ngMocks.get(FIRST)).toThrow();
  });

  it('excludes a forwarded empty string token', () => {
    const metadata = MockBuilder()
      .provide({ provide: forwardRef(() => ''), useValue: 'removed' })
      .exclude('')
      .build();

    expect(
      metadata.providers!.filter(
        provider =>
          typeof provider === 'object' &&
          'provide' in provider &&
          provider.provide === '',
      ),
    ).toEqual([]);
  });

  it('excludes a direct empty string token', () => {
    const recipe = { provide: '', useValue: 'removed' };
    const metadata = MockBuilder()
      .provide(recipe)
      .exclude('')
      .build();

    expect(metadata.providers).not.toContain(recipe);
  });

  it('does not read the value of an excluded recipe', () => {
    let reads = 0;
    MockBuilder()
      .provide({
        provide: forwardRef(() => FIRST),
        get useValue() {
          reads += 1;
          return 'unused';
        },
      })
      .exclude(FIRST)
      .build();

    expect(reads).toBe(0);
  });

  it('lets a later mock replace the forwarded provider', async () => {
    await MockBuilder()
      .provide(
        forwardRef(() => ({ provide: FIRST, useValue: 'removed' })),
      )
      .mock(FIRST, 'mocked');

    expect(ngMocks.get(FIRST)).toBe('mocked');
  });

  it('keeps only multi entries registered after an exclusion', async () => {
    const token = new InjectionToken<string[]>('multi');
    await MockBuilder()
      .provide(
        forwardRef(() => ({
          provide: token,
          multi: true,
          useValue: 'removed',
        })),
      )
      .exclude(token)
      .provide({ provide: token, multi: true, useValue: 'first' })
      .provide(
        forwardRef(() => ({
          provide: token,
          multi: true,
          useValue: 'last',
        })),
      );

    expect(ngMocks.get(token)).toEqual(['first', 'last']);
  });

  it('reuses an unchanged forwarded recipe', () => {
    const builder = MockBuilder().provide(
      forwardRef(() => ({ provide: FIRST, useValue: '' })),
    );
    const first = builder.build();
    const second = builder.build();

    expect(second.providers![0]).toBe(first.providers![0]);
  });

  it('isolates a token edit on a returned forward reference', async () => {
    const builder = MockBuilder().provide({
      provide: forwardRef(() => FIRST),
      useValue: 'current',
    });
    const providers = builder
      .build()
      .providers!.filter(
        provider =>
          typeof provider === 'object' &&
          'provide' in provider &&
          provider.provide === FIRST,
      );
    expect(providers.length).toBe(1);
    expect(builder.build().providers!.indexOf(providers[0])).not.toBe(
      -1,
    );

    // The returned recipe has a resolved token. The request still points to FIRST.
    const edited = Object.assign(providers[0], { provide: SECOND });
    expect(builder.build().providers!.indexOf(edited)).toBe(-1);
    await builder;

    expect(ngMocks.get(FIRST)).toBe('current');
    expect(() => ngMocks.get(SECOND)).toThrow();
    expect(edited.provide).toBe(SECOND);
  });

  it('retains a value declared on the provider prototype', async () => {
    class Recipe {
      public provide = forwardRef(() => FIRST);

      public get useValue(): string {
        return 'inherited';
      }
    }

    await MockBuilder().provide(new Recipe());
    expect(ngMocks.get(FIRST)).toBe('inherited');
  });

  it('preserves the factory receiver used by Angular', async () => {
    class Recipe {
      public provide = forwardRef(() => FIRST);
      public calls = 0;

      public get label(): string {
        return 'inherited';
      }

      public useFactory(): string {
        // View Engine can invoke the factory without a receiver.
        if (this) {
          this.calls += 1;
        }
        return this && this.label;
      }
    }

    const native = new Recipe();
    TestBed.configureTestingModule({ providers: [native] });
    const expected = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    const recipe = new Recipe();
    await MockBuilder().provide(recipe);
    expect(ngMocks.get(FIRST)).toBe(expected);
    expect(recipe.calls).toBe(native.calls);
  });

  it('uses the current receiver when factory recipes share a method', async () => {
    class Recipe {
      public provide = forwardRef(() => FIRST);

      public constructor(public readonly label: string) {}

      public useFactory(): string {
        return this && this.label;
      }
    }

    TestBed.configureTestingModule({
      providers: [new Recipe('current')],
    });
    const expected = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    MockBuilder().provide(new Recipe('initial')).build();
    await MockBuilder().provide(new Recipe('current'));
    expect(ngMocks.get(FIRST)).toBe(expected);
  });

  it('uses the current receiver when an own factory method is copied', async () => {
    const first = {
      provide: forwardRef(() => FIRST),
      label: 'initial',
      useFactory(): string {
        return this && this.label;
      },
    };
    const current = { ...first, label: 'current' };
    TestBed.configureTestingModule({ providers: [current] });
    const expected = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    MockBuilder().provide(first).build();
    await MockBuilder().provide(current);
    expect(ngMocks.get(FIRST)).toBe(expected);
  });

  it('uses the supplied factory receiver when a token is forwarded after a direct registration', async () => {
    const first = {
      provide: FIRST,
      useFactory(): string {
        return this && this.provide === FIRST
          ? 'direct'
          : 'forwarded';
      },
    };
    const current = { ...first, provide: forwardRef(() => FIRST) };
    TestBed.configureTestingModule({ providers: [current] });
    const expected = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    // Both registrations resolve to FIRST. The factory can still see the
    // original token on its receiver when Angular calls it as a method.
    MockBuilder().provide(first).build();
    await MockBuilder().provide(current);
    expect(ngMocks.get(FIRST)).toBe(expected);
  });

  it('uses the supplied factory receiver when a dependency becomes a forward reference', async () => {
    const dependency = { provide: SECOND, useValue: 'injected' };
    const first = {
      provide: FIRST,
      deps: [SECOND],
      useFactory(value: string): string {
        return this && this.deps && this.deps[0] === SECOND
          ? 'direct'
          : value;
      },
    };
    const current = { ...first, deps: [forwardRef(() => SECOND)] };
    TestBed.configureTestingModule({
      providers: [dependency, current],
    });
    const expected = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    MockBuilder().provide([dependency, first]).build();
    await MockBuilder().provide([dependency, current]);
    expect(ngMocks.get(FIRST)).toBe(expected);
  });

  it('reads a dependency list equally for class and factory recipes', () => {
    class Target {}
    let reads = 0;
    const recipe = {
      provide: FIRST,
      useClass: Target,
      get deps() {
        reads += 1;
        return [SECOND];
      },
    };
    MockBuilder().provide(recipe).build();
    const classReads = reads;

    reads = 0;
    MockBuilder()
      .provide({
        provide: FIRST,
        useFactory: () => new Target(),
        get deps() {
          reads += 1;
          return [SECOND];
        },
      })
      .build();
    expect(reads).toBe(classReads);
  });

  it('reads factory dependencies as often as class dependencies on build and reuse', () => {
    class Target {}
    let reads = 0;
    const deps = [SECOND];
    Object.defineProperty(deps, 0, {
      get: () => {
        reads += 1;
        return SECOND;
      },
    });

    // Both recipes need the same dependency scan and cache comparison.
    const baseline = MockBuilder().provide({
      provide: Target,
      useClass: Target,
      deps,
    });
    baseline.build();
    const initialReads = reads;
    reads = 0;
    baseline.build();
    const reuseReads = reads;

    reads = 0;
    const builder = MockBuilder().provide({
      provide: FIRST,
      useFactory: (value: string) => value,
      deps,
    });
    const first = builder.build();
    expect(reads).toBe(initialReads);

    reads = 0;
    const second = builder.build();
    expect(reads).toBe(reuseReads);
    expect(second.providers![0]).toBe(first.providers![0]);
  });

  it('does not read the previous factory getter while matching a new recipe', () => {
    let reads = 0;
    const useFactory = () => 'value';
    const first = {
      provide: FIRST,
      get useFactory() {
        reads += 1;
        return useFactory;
      },
    };
    MockBuilder().provide(first).build();
    const initial = reads;

    const current = { provide: FIRST, useFactory };
    const metadata = MockBuilder().provide(current).build();
    expect(metadata.providers!.indexOf(current)).not.toBe(-1);
    expect(metadata.providers!.indexOf(first)).toBe(-1);
    expect(reads).toBe(initial);
  });

  it('accepts a factory whose proxy hides a dependency descriptor', async () => {
    const recipe = new Proxy(
      { provide: FIRST, deps: [], useFactory: () => 'value' },
      {
        // The proxy lists deps and allows normal reads, but hides its descriptor.
        getOwnPropertyDescriptor: (target, key) =>
          key === 'deps'
            ? undefined
            : Object.getOwnPropertyDescriptor(target, key),
      },
    );
    const builder = MockBuilder().provide(recipe);
    builder.build();
    await builder;
    expect(ngMocks.get(FIRST)).toBe('value');
  });

  it('scans dependencies once per cache comparison for a recipe with extra fields', () => {
    let reads = 0;
    const deps = [SECOND];
    Object.defineProperty(deps, 0, {
      get: () => {
        reads += 1;
        return SECOND;
      },
    });
    const recipe = {
      provide: FIRST,
      deps,
      useFactory: (value: string) => value,
      label: 'extra',
    };
    const builder = MockBuilder().provide(recipe);
    const first = builder.build();
    reads = 0;

    const second = builder.build();
    // Formatting either provider can read the dependency getter again.
    expect(second.providers![0] === first.providers![0]).toBe(true);
    expect(reads).toBe(1);
  });

  it('does not read a new factory getter before taking the recipe snapshot', () => {
    let reads = 0;
    const useFactory = () => 'value';
    const current = {
      provide: FIRST,
      get useFactory() {
        reads += 1;
        return useFactory;
      },
    };
    const first = { provide: FIRST, useFactory };
    MockBuilder().provide(first).build();
    const metadata = MockBuilder().provide(current).build();
    expect(metadata.providers!.indexOf(current)).not.toBe(-1);
    expect(metadata.providers!.indexOf(first)).toBe(-1);
    expect(reads).toBe(1);
  });

  it('keeps the identity of a repeated multi provider', () => {
    const recipe = {
      provide: forwardRef(() => FIRST),
      useFactory: () => ({}),
      multi: true,
    };
    const metadata = MockBuilder().provide([recipe, recipe]).build();
    const groups = metadata.providers!.filter(Array.isArray);

    expect(groups.length).toBe(1);
    expect(groups[0].length).toBe(2);
    expect(groups[0][0]).toBe(groups[0][1]);
  });

  it('distinguishes repeated and independent multi factories in the cache', () => {
    const recipe = {
      provide: forwardRef(() => FIRST),
      useFactory: () => ({}),
      multi: true,
    };
    const first = MockBuilder().provide([recipe, recipe]).build();
    const second = MockBuilder()
      .provide([recipe, { ...recipe }])
      .build();
    const third = MockBuilder().provide([recipe, recipe]).build();

    expect(second.providers![0]).not.toBe(first.providers![0]);
    expect(third.providers![0]).not.toBe(second.providers![0]);
  });
});

describe('MockBuilder:faster forwarded providers:unchanged multi factory', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses an unchanged forwarded multi factory after reset', async () => {
    const token = new InjectionToken<string[]>('multi');
    let calls = 0;
    const builder = MockBuilder().provide({
      provide: forwardRef(() => token),
      multi: true,
      useFactory: () => {
        calls += 1;
        return 'current';
      },
    });
    await builder;
    expect(ngMocks.get(token)).toEqual(['current']);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(token)).toEqual(['current']);
    expect(calls).toBe(1);
  });
});

describe('MockBuilder:faster forwarded providers:resolved factory reuse', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses a resolved factory after Angular invokes it', async () => {
    let calls = 0;
    const builder = MockBuilder().provide({
      provide: forwardRef(() => FIRST),
      useFactory: () => {
        calls += 1;
        return 'current';
      },
    });
    await builder;
    expect(ngMocks.get(FIRST)).toBe('current');
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(FIRST)).toBe('current');
    expect(calls).toBe(1);
  });
});

describe('MockBuilder:faster forwarded providers:factory configuration changes', () => {
  ngMocks.faster();

  it('refreshes a factory when its own configuration changes', async () => {
    const warnings: string[][] = [];
    const warn = console.warn;
    try {
      console.warn = (...args: string[]) => {
        warnings.push(args);
      };
      let calls = 0;
      const recipe = {
        provide: FIRST,
        label: 'initial',
        useFactory(): string {
          calls += 1;
          // View Engine can invoke the factory without a receiver.
          return this ? this.label : 'unbound';
        },
      };
      const native = { ...recipe, label: 'current' };
      TestBed.configureTestingModule({ providers: [native] });
      const expected = ngMocks.get(FIRST);
      TestBed.resetTestingModule();
      calls = 0;

      const builder = MockBuilder().provide(recipe);
      await builder;
      expect(warnings).toEqual([[fasterWarning]]);
      const initial = ngMocks.get(FIRST);
      expect(initial).toBe(
        expected === 'current' ? 'initial' : expected,
      );
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(FIRST)).toBe(initial);
      expect(calls).toBe(1);
      expect(warnings).toEqual([[fasterWarning]]);
      TestBed.resetTestingModule();

      recipe.label = 'current';
      await builder;
      expect(ngMocks.get(FIRST)).toBe(expected);
      expect(calls).toBe(2);
      expect(warnings).toEqual([[fasterWarning], [fasterWarning]]);
      TestBed.resetTestingModule();

      const fresh = { ...recipe, label: 'initial' };
      await MockBuilder().provide(fresh);
      expect(ngMocks.get(FIRST)).toBe(initial);
      expect(calls).toBe(3);
    } finally {
      console.warn = warn;
    }
    // Switching from native TestBed to the builder and changing each recipe require separate rebuilds.
    expect(warnings).toEqual([
      [fasterWarning],
      [fasterWarning],
      [fasterWarning],
    ]);
  });
});

describe('MockBuilder:faster forwarded providers:symbol property changes', () => {
  ngMocks.faster();

  it('refreshes a forwarded factory when its symbol property changes', async () => {
    const warnings: string[][] = [];
    const warn = console.warn;
    try {
      console.warn = (...args: string[]) => {
        warnings.push(args);
      };
      const label = Symbol('label');
      let calls = 0;
      const recipe = {
        provide: forwardRef(() => FIRST),
        useFactory(): string {
          calls += 1;
          const field =
            this && Object.getOwnPropertyDescriptor(this, label);
          return field ? field.value : 'unbound';
        },
      };
      const native = Object.assign(
        { ...recipe },
        { [label]: 'current' },
      );
      TestBed.configureTestingModule({ providers: [native] });
      const expected = ngMocks.get(FIRST);
      TestBed.resetTestingModule();
      calls = 0;

      Object.assign(recipe, { [label]: 'initial' });
      const builder = MockBuilder().provide(recipe);
      await builder;
      expect(warnings).toEqual([[fasterWarning]]);
      const initial = ngMocks.get(FIRST);
      expect(initial).toBe(
        expected === 'current' ? 'initial' : expected,
      );
      TestBed.resetTestingModule();

      await builder;
      expect(ngMocks.get(FIRST)).toBe(initial);
      expect(calls).toBe(1);
      expect(warnings).toEqual([[fasterWarning]]);
      TestBed.resetTestingModule();

      Object.assign(recipe, { [label]: 'current' });
      await builder;
      expect(ngMocks.get(FIRST)).toBe(expected);
      expect(calls).toBe(2);
    } finally {
      console.warn = warn;
    }
    // Switching from native TestBed to the builder and changing each recipe require separate rebuilds.
    expect(warnings).toEqual([[fasterWarning], [fasterWarning]]);
  });
});

describe('MockBuilder:faster forwarded providers:class recipe token forwarding', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('refreshes a class recipe when its token becomes a forward reference', async () => {
    let calls = 0;
    class Recipe {
      public provide: FactoryProvider['provide'] = FIRST;

      public useFactory(): string {
        calls += 1;
        return this && this.provide === FIRST
          ? 'direct'
          : 'forwarded';
      }
    }

    const recipe = new Recipe();
    const builder = MockBuilder().provide(recipe);
    await builder;
    const initial = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(FIRST)).toBe(initial);
    expect(calls).toBe(1);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    recipe.provide = forwardRef(() => FIRST);
    await builder;
    expect(ngMocks.get(FIRST)).toBe('forwarded');
    expect(calls).toBe(2);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('MockBuilder:faster forwarded providers:object recipe token forwarding', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('reuses an unchanged factory and refreshes it when the same recipe starts forwarding its token', async () => {
    let calls = 0;
    const recipe: FactoryProvider = {
      provide: FIRST,
      useFactory(): string {
        calls += 1;
        // View Engine can invoke the factory without a receiver.
        return this && this.provide === FIRST
          ? 'direct'
          : 'forwarded';
      },
    };
    const builder = MockBuilder().provide(recipe);
    await builder;
    const initial = ngMocks.get(FIRST);
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(FIRST)).toBe(initial);
    expect(calls).toBe(1);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    recipe.provide = forwardRef(() => FIRST);
    await builder;
    expect(ngMocks.get(FIRST)).toBe('forwarded');
    expect(calls).toBe(2);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});
