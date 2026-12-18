import {
  Component,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'kept-value-page',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class PageComponent {}

@NgModule({})
class TargetModule {}

// View Engine can copy plain objects while compiling value providers.
class Options {
  public page = PageComponent;
  public label = 'initial';
}

const OPTIONS = new InjectionToken<Options>('options');

describe('MockBuilder:kept values', () => {
  it('shares a remapped value between a module and its forwarded wrapper', async () => {
    const source = new Options();
    const wrapped = new InjectionToken<Options>('wrapped');
    @NgModule({ providers: [{ provide: OPTIONS, useValue: source }] })
    class OptionsModule {}
    @NgModule({
      imports: [
        {
          ngModule: forwardRef(() => OptionsModule),
          providers: [{ provide: wrapped, useValue: source }],
        },
      ],
    })
    class ParentOptionsModule {}

    await MockBuilder().keep(ParentOptionsModule).mock(PageComponent);

    const value = ngMocks.get(OPTIONS);
    expect(ngMocks.get(wrapped)).toBe(value);
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(source.page).toBe(PageComponent);
  });

  it('shares a kept value between component and view providers', async () => {
    const view = new InjectionToken<Options>('view');
    const source = new Options();
    @Component({
      selector: 'kept-value-host',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: OPTIONS, useValue: source }],
      viewProviders: [{ provide: view, useValue: source }],
    })
    class HostComponent {}

    await MockBuilder()
      .mock(PageComponent)
      .mock(HostComponent)
      .keep(OPTIONS)
      .keep(view);
    const el = MockRender(HostComponent).point;
    const value = el.injector.get(OPTIONS);
    expect(el.injector.get(view)).toBe(value);
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(source.page).toBe(PageComponent);
  });

  it('keeps a shared nested value local to the current provider list', async () => {
    const config = new InjectionToken<{ pageOptions: Options }>(
      'config',
    );
    const source = new Options();
    const builder = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [
          { provide: config, useValue: { pageOptions: source } },
          { provide: OPTIONS, useValue: source },
        ],
      })
      .mock(PageComponent);
    builder.build();
    source.label = 'updated';
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(ngMocks.get(config).pageOptions).toBe(value);
    expect(value.label).toBe('updated');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(source.page).toBe(PageComponent);
  });

  it('shares one remapped value across repeated and distinct multi recipes', async () => {
    const pages = new InjectionToken<Options[]>('pages');
    const source = new Options();
    const recipe = { provide: pages, useValue: source, multi: true };
    const providers = [recipe, recipe, { ...recipe }];
    TestBed.configureTestingModule({ providers });
    const native = ngMocks.get(pages);
    expect(native[0]).toBe(source);
    expect(native[1]).toBe(source);
    expect(native[2]).toBe(source);
    TestBed.resetTestingModule();

    const builder = MockBuilder()
      .keep({ ngModule: TargetModule, providers })
      .mock(PageComponent);
    builder.build();
    await builder;
    const values = ngMocks.get(pages);
    expect(values.length).toBe(3);
    expect(values[0].page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(values[1]).toBe(values[0]);
    expect(values[2]).toBe(values[0]);
    expect(source.page).toBe(PageComponent);
  });

  it('preserves the multi flag and order when remapping kept values', async () => {
    const pages = new InjectionToken<Options[]>('pages');
    const first = new Options();
    const second = new Options();
    second.label = 'next';
    await MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [
          { provide: pages, useValue: first, multi: true },
          { provide: pages, useValue: second, multi: true },
        ],
      })
      .mock(PageComponent);

    const values = ngMocks.get(pages);
    expect(values.map(value => value.label)).toEqual([
      'initial',
      'next',
    ]);
    const mock = getMockedNgDefOf(PageComponent, 'c');
    expect(values.map(value => value.page)).toEqual([mock, mock]);
    expect(first.page).toBe(PageComponent);
    expect(second.page).toBe(PageComponent);
  });

  it('reads the multi flag once when remapping a kept wrapper value', async () => {
    let reads = 0;
    const source = new Options();
    const recipe = {
      provide: OPTIONS,
      useValue: source,
      get multi() {
        // A second read would turn the single value into an array.
        reads += 1;
        return reads === 2;
      },
    };
    await MockBuilder()
      .keep({ ngModule: TargetModule, providers: [recipe] })
      .mock(PageComponent);

    const value = ngMocks.get(OPTIONS);
    expect(reads).toBe(1);
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(source.page).toBe(PageComponent);
  });

  it('leaves unrelated recipe getters idle while remapping its value', async () => {
    let reads = 0;
    const recipe = {
      provide: OPTIONS,
      useValue: new Options(),
      get label() {
        reads += 1;
        return 'unused';
      },
    };
    const builder = MockBuilder()
      .keep({ ngModule: TargetModule, providers: [recipe] })
      .mock(PageComponent);
    builder.build();
    await builder;

    expect(ngMocks.get(OPTIONS).page).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
    expect(recipe.useValue.page).toBe(PageComponent);
    expect(reads).toBe(0);
  });

  it('retains the inherited provider token when remapping the value', async () => {
    class Recipe {
      public readonly useValue = new Options();

      public get provide(): InjectionToken<Options> {
        return OPTIONS;
      }
    }

    const recipe = new Recipe();
    await MockBuilder()
      .keep({ ngModule: TargetModule, providers: [recipe] })
      .mock(PageComponent);

    expect(ngMocks.get(OPTIONS).page).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
    expect(recipe.useValue.page).toBe(PageComponent);
  });

  it('ignores symbol keys hidden by a proxy during remapping', async () => {
    const hidden = Symbol('hidden');
    const source = new Proxy(
      Object.assign(new Options(), { [hidden]: 'private' }),
      {
        getOwnPropertyDescriptor: (target, key) =>
          key === hidden
            ? undefined
            : Object.getOwnPropertyDescriptor(target, key),
      },
    );

    await MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: OPTIONS, useValue: source }],
      })
      .mock(PageComponent);

    const value = ngMocks.get(OPTIONS);
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(Object.getOwnPropertySymbols(value)).not.toContain(hidden);
    expect(source[hidden]).toBe('private');
  });

  it('remaps references under symbol keys and preserves shared values', async () => {
    const page = Symbol('page');
    const label = Symbol('label');
    const hidden = Symbol('hidden');
    const shared = { label: 'kept' };
    const source = Object.assign(new Options(), {
      [page]: PageComponent,
      [label]: shared,
    });
    Object.defineProperty(source, hidden, { value: 'private' });
    await MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: OPTIONS, useValue: source }],
      })
      .mock(PageComponent);

    const actual = ngMocks.get(OPTIONS);
    expect(actual.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(Object.getOwnPropertyDescriptor(actual, page)!.value).toBe(
      actual.page,
    );
    expect(
      Object.getOwnPropertyDescriptor(actual, label)!.value,
    ).toBe(shared);
    expect(
      Object.getOwnPropertyDescriptor(actual, hidden),
    ).toBeUndefined();
    expect(Object.getOwnPropertyDescriptor(source, page)!.value).toBe(
      PageComponent,
    );
  });

  it('isolates edits to a returned remapped recipe', async () => {
    const source = new Options();
    const builder = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: OPTIONS, useValue: source }],
      })
      .mock(PageComponent);
    const first = builder.build();
    const recipe = first.imports![0].providers[0];
    recipe.useValue = new Options();
    recipe.useValue.label = 'edited';

    await builder;
    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('initial');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(recipe.useValue.label).toBe('edited');
    expect(source.page).toBe(PageComponent);
  });

  it('ignores a hidden multi flag added to a returned remapped recipe', async () => {
    const builder = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: OPTIONS, useValue: new Options() }],
      })
      .mock(PageComponent);
    const recipe = builder.build().imports![0].providers[0];
    Object.defineProperty(recipe, 'multi', { value: true });
    await builder;

    expect(ngMocks.get(OPTIONS).page).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
    expect(recipe.multi).toBe(true);
  });

  it('reuses a wrapper with an unchanged forwarded provider token', () => {
    const recipe = {
      provide: forwardRef(() => OPTIONS),
      useValue: new Options(),
    };
    const builder = MockBuilder()
      .keep({ ngModule: TargetModule, providers: [recipe] })
      .mock(PageComponent);
    const first = builder.build().imports![0];

    expect(builder.build().imports![0] === first).toBe(true);
  });

  it('isolates edits inside a returned remapped value', async () => {
    const source = { options: new Options() };
    const config = new InjectionToken<typeof source>('config');
    const builder = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: config, useValue: source }],
      })
      .mock(PageComponent);
    const first = builder.build().imports![0];
    expect(builder.build().imports![0] === first).toBe(true);

    // Neither the recipe nor its value changes identity.
    const edited = first.providers[0].useValue.options;
    edited.label = 'edited';
    await builder;

    const value = ngMocks.get(config).options;
    expect(value.label).toBe('initial');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(edited.label).toBe('edited');
    expect(source.options.label).toBe('initial');
    expect(source.options.page).toBe(PageComponent);
  });

  it('refreshes the prototype of a remapped value', async () => {
    class UpdatedOptions extends Options {}
    const source = new Options();
    const builder = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: OPTIONS, useValue: source }],
      })
      .mock(PageComponent);
    builder.build();
    Object.setPrototypeOf(source, UpdatedOptions.prototype);
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(value instanceof UpdatedOptions).toBe(true);
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(source.page).toBe(PageComponent);
  });

  it('invalidates a remapped value after a symbol property changes', async () => {
    const key = Symbol('label');
    const source = Object.assign(new Options(), { [key]: 'first' });
    const builder = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: OPTIONS, useValue: source }],
      })
      .mock(PageComponent);
    builder.build();
    Object.assign(source, { [key]: 'second' });
    await builder;

    const actual = ngMocks.get(OPTIONS);
    expect(actual.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(Object.getOwnPropertyDescriptor(actual, key)!.value).toBe(
      'second',
    );
  });

  it('preserves accessors without reading them during remapping or reuse', () => {
    let reads = 0;
    let label = 'first';
    const source = new Options();
    Object.defineProperty(source, 'label', {
      enumerable: true,
      get: () => {
        reads += 1;
        return label;
      },
      set: (value: string) => {
        label = value;
      },
    });
    const builder = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: OPTIONS, useValue: source }],
      })
      .mock(PageComponent);
    const first = builder.build();
    const second = builder.build();
    expect(first.imports![0] === second.imports![0]).toBe(true);
    expect(reads).toBe(0);

    TestBed.configureTestingModule(second);
    const actual = ngMocks.get(OPTIONS);
    expect(actual.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(reads).toBe(0);
    actual.label = 'second';
    expect(label).toBe('second');
    expect(actual.label).toBe('second');
    expect(reads).toBe(1);
  });

  it('keeps getters on ordinary data idle even when its keys resemble a recipe', () => {
    let reads = 0;
    const source = {
      page: PageComponent,
      provide: OPTIONS,
      get useValue() {
        reads += 1;
        return false;
      },
    };
    const token = new InjectionToken<typeof source>('data');
    const builder = MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: token, useValue: source }],
      })
      .mock(PageComponent);
    const first = builder.build();
    const second = builder.build();
    expect(second.imports![0] === first.imports![0]).toBe(true);
    expect(reads).toBe(0);

    TestBed.configureTestingModule(second);
    const value = ngMocks.get(token);
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(value.useValue).toBe(false);
    expect(reads).toBe(1);
  });

  it('filters resolver tokens without calling route or resolver getters', async () => {
    let reads = 0;
    class Route extends Options {
      public resolve = {
        removed: 'removed',
        get current() {
          reads += 1;
          return 'retained';
        },
      };
    }
    const route = new Route();
    Object.defineProperty(route, 'canActivate', {
      enumerable: true,
      get: () => {
        reads += 1;
        return [];
      },
    });
    const target = new InjectionToken<Route>('route');
    await MockBuilder()
      .keep({
        ngModule: TargetModule,
        providers: [{ provide: target, useValue: route }],
      })
      .exclude('removed');

    const actual = ngMocks.get(target);
    expect('removed' in actual.resolve).toBe(false);
    expect(reads).toBe(0);
    expect(actual.resolve.current).toBe('retained');
    expect(reads).toBe(1);
    expect(route.resolve.removed).toBe('removed');
  });
});
