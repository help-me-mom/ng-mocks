import {
  FactoryProvider,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const FIRST = new InjectionToken<string>('FIRST');
const SECOND = new InjectionToken<string>('SECOND');
const TARGET = new InjectionToken<string | boolean>('TARGET');

@NgModule({})
class TargetModule {}

@Injectable()
class TargetService {
  public value = 'original';
}

describe('MockBuilder:cache providers', () => {
  afterEach(ngMocks.reset);

  it('does not read an excluded wrapper value when caching or reusing the module', async () => {
    let reads = 0;
    class Recipe {
      public provide = FIRST;

      public get useValue(): string {
        reads += 1;
        return 'unused';
      }
    }

    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [new Recipe()],
    }).exclude(FIRST);
    builder.build();
    await builder;
    expect(() => ngMocks.get(FIRST)).toThrow();
    expect(reads).toBe(0);
  });

  it('isolates a fresh caller from changes to the first provider', async () => {
    const first = { provide: TARGET, useValue: 'initial' };
    const metadata = MockBuilder().provide(first).build();
    const providers = metadata.providers!.filter(
      provider =>
        typeof provider === 'object' &&
        'provide' in provider &&
        provider.provide === TARGET,
    );
    expect(providers.length).toBe(1);
    expect(providers[0]).toBe(first);
    first.useValue = 'updated';

    await MockBuilder().provide({
      provide: TARGET,
      useValue: 'initial',
    });
    expect(ngMocks.get(TARGET)).toBe('initial');
  });

  it('isolates cached factory dependencies from the first caller', async () => {
    const useFactory = (value: string) => value;
    const deps = [FIRST];
    const values = [
      { provide: FIRST, useValue: 'first' },
      { provide: SECOND, useValue: 'second' },
    ];
    MockBuilder()
      .provide(values)
      .provide({ provide: TARGET, useFactory, deps })
      .build();
    deps[0] = SECOND;

    await MockBuilder()
      .provide(values)
      .provide({ provide: TARGET, useFactory, deps: [FIRST] });
    expect(ngMocks.get(TARGET)).toBe('first');
  });

  it('reuses a generated token provider until its factory changes', async () => {
    const builder = MockBuilder().mock(FIRST, 'original');
    const provider: FactoryProvider = builder.build().providers![0];
    expect(builder.build().providers![0]).toBe(provider);

    const edited = () => 'edited';
    provider.useFactory = edited;
    await MockBuilder().mock(FIRST, 'original');

    expect(ngMocks.get(FIRST)).toBe('original');
    expect(provider.useFactory).toBe(edited);
  });

  it('keeps an added dependency local to the returned mock provider', async () => {
    let calls = 0;
    const other = {
      provide: SECOND,
      useFactory: () => {
        calls += 1;
        return 'other';
      },
    };
    const builder = MockBuilder().mock(FIRST).provide(other);
    const provider: FactoryProvider = builder.build().providers![0];
    expect(builder.build().providers![0]).toBe(provider);

    // The next build must leave the unrelated factory idle.
    provider.deps!.push(SECOND);
    await MockBuilder().mock(FIRST).provide(other);

    expect(ngMocks.get(FIRST)).toBeUndefined();
    expect(calls).toBe(0);
    expect(provider.deps).toContain(SECOND);
  });

  it('ignores a hidden multi flag added to a generated wrapper factory', async () => {
    const wrapper = {
      ngModule: TargetModule,
      providers: [{ provide: FIRST, useValue: 'real' }],
    };
    const builder = MockBuilder().mock(wrapper);
    const first = builder.build().imports![0];
    expect(builder.build().imports![0]).toBe(first);

    const provider: FactoryProvider = first.providers[0];
    Object.defineProperty(provider, 'multi', { value: true });
    await MockBuilder().mock(wrapper);

    expect(ngMocks.get(FIRST)).toBe('');
    expect(provider.multi).toBe(true);
  });

  it('isolates a wrapper recipe and retains the supplied value', async () => {
    const value = new TargetService();
    const recipe = { provide: TargetService, useValue: value };
    MockBuilder({
      ngModule: TargetModule,
      providers: [recipe],
    }).build();
    recipe.useValue = new TargetService();

    await MockBuilder({
      ngModule: TargetModule,
      providers: [{ provide: TargetService, useValue: value }],
    });
    expect(ngMocks.get(TargetService)).toBe(value);
  });

  it('uses the current provider in a forwarded module recipe', async () => {
    let current = { provide: TARGET, useValue: 'initial' };
    const wrapper = {
      ngModule: TargetModule,
      providers: [forwardRef(() => current)],
    };
    MockBuilder(wrapper).build();
    current = { provide: TARGET, useValue: 'updated' };

    await MockBuilder(wrapper);
    expect(ngMocks.get(TARGET)).toBe('updated');
  });

  it('updates a forwarded token after the previous token was excluded', async () => {
    let current = FIRST;
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [
        { provide: forwardRef(() => current), useValue: 'current' },
      ],
    }).exclude(FIRST);
    builder.build();
    current = SECOND;
    await builder;

    expect(ngMocks.get(SECOND)).toBe('current');
    expect(() => ngMocks.get(FIRST)).toThrow();
  });

  it('resolves a fresh forwarded module recipe', async () => {
    const current = { provide: TARGET, useValue: 'updated' };
    await MockBuilder({
      ngModule: TargetModule,
      providers: [forwardRef(() => current)],
    });
    expect(ngMocks.get(TARGET)).toBe('updated');
  });

  it('reuses an unchanged forwarded module recipe', () => {
    const wrapper = {
      ngModule: TargetModule,
      providers: [
        forwardRef(() => ({ provide: TARGET, useValue: false })),
      ],
    };
    const first = MockBuilder(wrapper).build();
    const second = MockBuilder(wrapper).build();

    expect(second.imports![0]).toBe(first.imports![0]);
  });

  it('ignores a hidden value added to a returned factory', async () => {
    const builder = MockBuilder().keep({
      ngModule: TargetModule,
      providers: [
        {
          provide: forwardRef(() => FIRST),
          useFactory: () => 'current',
        },
      ],
    });
    const provider = builder.build().imports![0].providers[0];
    Object.defineProperty(provider, 'useValue', { value: 'edited' });
    await builder;

    expect(ngMocks.get(FIRST)).toBe('current');
    expect(provider.useValue).toBe('edited');
  });

  it('ignores a hidden multi flag added to a returned module recipe', async () => {
    const builder = MockBuilder().keep({
      ngModule: TargetModule,
      providers: [
        { provide: forwardRef(() => FIRST), useValue: 'current' },
      ],
    });
    const provider = builder.build().imports![0].providers[0];
    Object.defineProperty(provider, 'multi', { value: true });
    await builder;

    expect(ngMocks.get(FIRST)).toBe('current');
    expect(provider.multi).toBe(true);
  });

  it('isolates a token edit on a returned module recipe', async () => {
    const builder = MockBuilder().keep({
      ngModule: TargetModule,
      providers: [
        { provide: forwardRef(() => FIRST), useValue: 'current' },
      ],
    });
    const provider = builder.build().imports![0].providers[0];
    provider.provide = SECOND;
    await builder;

    expect(ngMocks.get(FIRST)).toBe('current');
    expect(() => ngMocks.get(SECOND)).toThrow();
    expect(provider.provide).toBe(SECOND);
  });

  it('isolates a value edit on a returned module recipe', async () => {
    const builder = MockBuilder().keep({
      ngModule: TargetModule,
      providers: [
        { provide: forwardRef(() => FIRST), useValue: 'current' },
      ],
    });
    const provider = builder.build().imports![0].providers[0];
    expect(provider.provide).toBe(FIRST);
    // The resolved recipe delegates reads to the original until the field is redefined.
    Object.defineProperty(provider, 'useValue', { value: 'edited' });
    await builder;

    expect(ngMocks.get(FIRST)).toBe('current');
    expect(provider.useValue).toBe('edited');
  });

  describe('token defaults', () => {
    beforeEach(() => ngMocks.defaultMock(TARGET, () => true));
    afterEach(() => ngMocks.defaultMock(TARGET));

    it('keeps the registered default when the value is omitted', async () => {
      await MockBuilder().mock(TARGET);
      expect(ngMocks.get(TARGET)).toBe(true);
    });

    it('keeps the registered default when the token is its own mock', async () => {
      await MockBuilder().mock(TARGET, TARGET);
      expect(ngMocks.get(TARGET)).toBe(true);
    });

    it('keeps the default for a token passed twice by forward reference', async () => {
      const ref = forwardRef(() => TARGET);
      await MockBuilder().mock(ref, ref);
      expect(ngMocks.get(TARGET)).toBe(true);
    });

    it('keeps the default when the second argument is the resolved token', async () => {
      await MockBuilder().mock(
        forwardRef(() => TARGET),
        TARGET,
      );
      expect(ngMocks.get(TARGET)).toBe(true);
    });

    it('accepts explicit undefined for a forwarded token', async () => {
      const ref = forwardRef(() => TARGET);
      await MockBuilder().mock(ref, undefined);
      expect(ngMocks.get(TARGET)).toBeUndefined();
    });

    it('keeps automatic defaults in the mock list', async () => {
      await MockBuilder(null, TARGET);
      expect(ngMocks.get(TARGET)).toBe(true);
    });

    it('discards a cached default for an explicit undefined', async () => {
      MockBuilder().mock(TARGET).build();
      await MockBuilder().mock(TARGET, undefined);
      expect(ngMocks.get(TARGET)).toBeUndefined();
    });

    it('allows explicit undefined with configuration', async () => {
      await MockBuilder().mock(TARGET, undefined, { export: true });
      expect(ngMocks.get(TARGET)).toBeUndefined();
    });
  });

  it('retains a function supplied for a forwarded token', async () => {
    const token = new InjectionToken<() => string>('callback');
    const callback = () => 'value';
    await MockBuilder().mock(
      forwardRef(() => token),
      callback,
    );
    expect(ngMocks.get(token)).toBe(callback);
  });

  it('removes a provided token excluded through the same forward reference', async () => {
    const ref = forwardRef(() => TARGET);
    await MockBuilder()
      .provide({ provide: ref, useValue: 'removed' })
      .exclude(ref);
    expect(() => ngMocks.get(TARGET)).toThrow();
  });

  it('preserves multi providers wrapped in forward references', async () => {
    const token = new InjectionToken<string[]>('multi');
    await MockBuilder().provide([
      forwardRef(() => ({
        provide: token,
        multi: true,
        useValue: 'first',
      })),
      forwardRef(() => ({
        provide: token,
        multi: true,
        useValue: 'last',
      })),
    ]);
    expect(ngMocks.get(token)).toEqual(['first', 'last']);
  });

  it('mocks a forward-referenced token like a direct token', async () => {
    await MockBuilder(null, [FIRST, forwardRef(() => SECOND)]);
    expect(ngMocks.get(FIRST)).toBeUndefined();
    expect(ngMocks.get(SECOND)).toBeUndefined();
  });

  it('uses changed dependencies with the same factory', () => {
    const useFactory = (value: string) => value;
    MockBuilder()
      .provide({ provide: FIRST, useValue: 'first' })
      .provide({ provide: SECOND, useValue: 'second' })
      .provide({ provide: TARGET, useFactory, deps: [FIRST] })
      .build();

    const module = MockBuilder()
      .provide({ provide: FIRST, useValue: 'first' })
      .provide({ provide: SECOND, useValue: 'second' })
      .provide({ provide: TARGET, useFactory, deps: [SECOND] })
      .build();
    TestBed.configureTestingModule(module);

    expect(ngMocks.get(TARGET)).toBe('second');
    expect(ngMocks.get(FIRST)).toBe('first');
    expect(ngMocks.get(SECOND)).toBe('second');
  });

  it('uses a changed token in ModuleWithProviders', () => {
    MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: FIRST, useValue: 'value' }],
      })
      .build();

    const module = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: SECOND, useValue: 'value' }],
      })
      .build();
    TestBed.configureTestingModule(module);

    expect(ngMocks.get(SECOND)).toBe('value');
    expect(() => ngMocks.get(FIRST)).toThrow();
  });

  it('uses a changed precise flag with the same mock object', () => {
    const mock = { value: 'mock' };
    MockBuilder()
      .mock(TargetService, mock, { precise: false })
      .build();

    const module = MockBuilder()
      .mock(TargetService, mock, { precise: true })
      .build();
    TestBed.configureTestingModule(module);

    expect(ngMocks.get(TargetService)).toBe(mock);
    expect(mock.value).toBe('mock');
  });

  it('reuses equal falsy provider recipes', () => {
    const first = MockBuilder()
      .provide({ provide: TARGET, useValue: false })
      .build();
    const second = MockBuilder()
      .provide({ provide: TARGET, useValue: false })
      .build();
    TestBed.configureTestingModule(second);

    expect(second.providers![0]).toBe(first.providers![0]);
    expect(ngMocks.get(TARGET)).toBe(false);
  });

  it('updates dependency when reusing an options object', async () => {
    const options = { dependency: true };
    const builder = MockBuilder().keep(TargetService, options);
    builder.build();
    options.dependency = false;
    await builder;
    expect(ngMocks.get(TargetService).value).toBe('original');
  });

  it('keeps the dependency when supplied fresh options', async () => {
    await MockBuilder().keep(TargetService, { dependency: false });
    expect(ngMocks.get(TargetService).value).toBe('original');
  });
});
