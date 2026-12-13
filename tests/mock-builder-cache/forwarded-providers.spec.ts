import { forwardRef, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const FIRST = new InjectionToken<string>('first');
const SECOND = new InjectionToken<string>('second');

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
