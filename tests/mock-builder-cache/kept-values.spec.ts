import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getMockedNgDefOf, MockBuilder, ngMocks } from 'ng-mocks';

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
