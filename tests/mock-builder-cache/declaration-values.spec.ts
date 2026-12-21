import {
  Component,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  MockBuilder,
  MockComponent,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'declaration-value-page',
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

/**
 * Cached provider values could retain an earlier component when declarations or providers changed.
 * Check that module, wrapper and view providers reference the current mock and preserve shared values.
 * A kept module's reference must leave the page's local dependencies mocked.
 */
describe('MockBuilder:declaration values', () => {
  it('remaps a kept value after its component is added to declarations', async () => {
    const declarations: Array<typeof PageComponent> = [];
    const source = new Options();
    @NgModule({
      declarations,
      providers: [{ provide: OPTIONS, useValue: source }],
    })
    class ChangedDeclarationsModule {}

    const builder = MockBuilder()
      .mock(ChangedDeclarationsModule)
      .keep(OPTIONS);
    builder.build();
    declarations.push(PageComponent);
    await builder;

    expect(ngMocks.get(OPTIONS).page).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
    expect(source.page).toBe(PageComponent);
  });

  it('updates inherited tokens and a hidden multi flag on a remapped recipe', async () => {
    const pages = new InjectionToken<Options[]>('pages');
    const parent: {
      provide: InjectionToken<Options> | InjectionToken<Options[]>;
    } = { provide: OPTIONS };
    const recipe: typeof parent & {
      useValue: Options;
      multi: boolean;
    } = Object.create(parent);
    recipe.useValue = new Options();
    Object.defineProperty(recipe, 'multi', {
      value: false,
      writable: true,
    });
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class ChangedTokenModule {}

    const builder = MockBuilder()
      .keep(ChangedTokenModule)
      .mock(PageComponent);
    builder.build();
    parent.provide = pages;
    recipe.multi = true;
    await builder;
    const values = ngMocks.get(pages);
    expect(values.length).toBe(1);
    expect(values[0].page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('resolves a view provider before the referenced component is built', async () => {
    const source = new Options();
    @Component({
      selector: 'kept-view-page',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [{ provide: OPTIONS, useValue: source }],
    })
    class ViewComponent {}

    await MockBuilder()
      .mock(ViewComponent)
      .mock(PageComponent)
      .keep(OPTIONS);
    const value =
      MockRender(ViewComponent).point.injector.get(OPTIONS);
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(source.page).toBe(PageComponent);
  });

  it('uses the selected component when a provider is its only reference', () => {
    const mock = MockComponent(PageComponent);
    const source = new Options();
    TestBed.configureTestingModule({
      declarations: [mock],
      imports: [
        {
          ngModule: TargetModule,
          providers: [{ provide: OPTIONS, useValue: source }],
        },
      ],
    });

    expect(ngMocks.get(OPTIONS).page).toBe(mock);
    expect(source.page).toBe(PageComponent);
  });

  it('keeps the dependency policy of a page referenced from a kept module', async () => {
    @Injectable()
    class LocalService {
      public read(): string {
        return 'real';
      }
    }

    @Component({
      selector: 'kept-local-page',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [LocalService],
    })
    class LocalPageComponent {}

    @NgModule({
      providers: [
        { provide: OPTIONS, useValue: { page: LocalPageComponent } },
      ],
    })
    class LocalPageModule {}

    await MockBuilder()
      .keep(LocalPageModule)
      .mock(LocalPageComponent);
    const render = MockRenderFactory(LocalPageComponent);
    render.configureTestBed();
    const options = ngMocks.get(OPTIONS);
    expect(options.page).toBe(
      getMockedNgDefOf(LocalPageComponent, 'c'),
    );
    const fixture = render();
    const el = fixture.point;
    expect(el.injector.get(LocalService).read()).toBeUndefined();
    expect(fixture.debugElement.injector.get(OPTIONS)).toBe(options);
  });

  it('refreshes a remapped value after replacing a provider list entry', async () => {
    const providers = [{ provide: OPTIONS, useValue: new Options() }];
    @NgModule({ declarations: [PageComponent], providers })
    class ChangedEntryModule {}

    const builder = MockBuilder()
      .keep(ChangedEntryModule)
      .mock(PageComponent);
    builder.build();
    providers[0] = { provide: OPTIONS, useValue: new Options() };
    providers[0].useValue.label = 'current';
    await builder;
    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('current');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('refreshes a provider list entry supplied by a getter', async () => {
    let recipe = { provide: OPTIONS, useValue: new Options() };
    const providers = [recipe];
    Object.defineProperty(providers, 0, {
      get: () => recipe,
    });
    @NgModule({ declarations: [PageComponent], providers })
    class GetterEntryModule {}

    const builder = MockBuilder()
      .keep(GetterEntryModule)
      .mock(PageComponent);
    builder.build();
    recipe = { provide: OPTIONS, useValue: new Options() };
    recipe.useValue.label = '';
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('tracks replacements inside nested provider lists', async () => {
    const providers = [{ provide: OPTIONS, useValue: new Options() }];
    @NgModule({
      declarations: [PageComponent],
      providers: [providers],
    })
    class NestedEntryModule {}

    const builder = MockBuilder()
      .keep(NestedEntryModule)
      .mock(PageComponent);
    builder.build();
    providers[0] = { provide: OPTIONS, useValue: new Options() };
    providers[0].useValue.label = 'nested';
    await builder;
    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('nested');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('refreshes a replaced entry in a nested module wrapper', async () => {
    const providers = [{ provide: OPTIONS, useValue: new Options() }];
    @NgModule({
      imports: [{ ngModule: TargetModule, providers }],
    })
    class WrapperParentModule {}

    const builder = MockBuilder()
      .keep(WrapperParentModule)
      .mock(PageComponent);
    builder.build();
    providers[0] = { provide: OPTIONS, useValue: new Options() };
    providers[0].useValue.label = 'current';
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('current');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('refreshes a nested wrapper after its whole provider list changes', async () => {
    const wrapper = {
      ngModule: TargetModule,
      providers: [{ provide: OPTIONS, useValue: new Options() }],
    };
    @NgModule({ imports: [wrapper] })
    class ChangedWrapperModule {}

    const builder = MockBuilder()
      .keep(ChangedWrapperModule)
      .mock(PageComponent);
    builder.build();
    const current = new Options();
    current.label = 'current';
    wrapper.providers = [{ provide: OPTIONS, useValue: current }];
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('current');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('remaps a new value when the initial provider value was undefined', async () => {
    const recipe: {
      provide: typeof OPTIONS;
      useValue: Options | undefined;
    } = {
      provide: OPTIONS,
      useValue: undefined,
    };
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class EmptyValueModule {}

    const builder = MockBuilder()
      .keep(EmptyValueModule)
      .mock(PageComponent);
    builder.build();
    recipe.useValue = new Options();
    await builder;
    expect(ngMocks.get(OPTIONS).page).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
  });

  it('remaps the current result of a module provider getter', async () => {
    let current = new Options();
    const recipe = {
      provide: OPTIONS,
      get useValue() {
        return current;
      },
    };
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class GetterValueModule {}

    const builder = MockBuilder()
      .keep(GetterValueModule)
      .mock(PageComponent);
    builder.build();
    current = new Options();
    current.label = 'current';
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('current');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(current.page).toBe(PageComponent);
  });

  it('tracks inherited fields when a recipe also appears as data', async () => {
    const data = new InjectionToken<object>('data');
    const parent = { useValue: new Options() };
    const recipe: typeof parent & { provide: typeof OPTIONS } =
      Object.create(parent);
    recipe.provide = OPTIONS;
    @NgModule({
      declarations: [PageComponent],
      providers: [recipe, { provide: data, useValue: { recipe } }],
    })
    class RecipeDataModule {}

    const builder = MockBuilder()
      .keep(RecipeDataModule)
      .mock(PageComponent);
    builder.build();
    parent.useValue = new Options();
    parent.useValue.label = 'updated';
    await builder;
    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('updated');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('refreshes an inherited provider value', async () => {
    const parent = { useValue: new Options() };
    const recipe: { provide: typeof OPTIONS; useValue: Options } =
      Object.create(parent);
    recipe.provide = OPTIONS;
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class InheritedValueModule {}

    const builder = MockBuilder()
      .keep(InheritedValueModule)
      .mock(PageComponent);
    builder.build();
    parent.useValue = new Options();
    parent.useValue.label = 'current';
    await builder;
    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('current');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('updates a remapped value after replacing a declaration provider', async () => {
    const recipe = { provide: OPTIONS, useValue: new Options() };
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class LocalValueModule {}

    const builder = MockBuilder()
      .keep(LocalValueModule)
      .mock(PageComponent);
    const first = builder.build();
    expect(builder.build().imports![0]).toBe(first.imports![0]);

    recipe.useValue = new Options();
    recipe.useValue.label = 'changed';
    await builder;
    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('changed');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('refreshes a replaced value in a module provider', async () => {
    const recipe = { provide: OPTIONS, useValue: new Options() };
    @NgModule({ providers: [recipe] })
    class ChangedValueModule {}

    const builder = MockBuilder()
      .keep(ChangedValueModule)
      .mock(PageComponent);
    builder.build();
    recipe.useValue = new Options();
    recipe.useValue.label = 'current';
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('current');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(recipe.useValue.page).toBe(PageComponent);
  });

  it('shares a remapped value between a module and its wrapper', async () => {
    const pages = new InjectionToken<Options[]>('pages');
    const source = new Options();
    const recipe = { provide: pages, useValue: source, multi: true };
    @NgModule({ providers: [recipe] })
    class SharedValueModule {}

    const wrapper = {
      ngModule: SharedValueModule,
      providers: [recipe],
    };
    TestBed.configureTestingModule({ imports: [wrapper] });
    const native = ngMocks.get(pages);
    expect(native.length).toBe(2);
    expect(native[0]).toBe(native[1]);
    TestBed.resetTestingModule();

    await MockBuilder().keep(wrapper).mock(PageComponent);
    const values = ngMocks.get(pages);
    expect(values.length).toBe(2);
    expect(values[0]).toBe(values[1]);
    expect(values[0].page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('refreshes a view provider that stops sharing the component value', async () => {
    const view = new InjectionToken<Options>('view');
    const source = new Options();
    const recipe = { provide: view, useValue: source };
    @Component({
      selector: 'changed-view-provider',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: OPTIONS, useValue: source }],
      viewProviders: [recipe],
    })
    class HostComponent {}

    const builder = MockBuilder()
      .mock(PageComponent)
      .mock(HostComponent)
      .keep(OPTIONS)
      .keep(view);
    builder.build();
    recipe.useValue = new Options();
    recipe.useValue.label = 'current';
    await builder;

    const el = MockRender(HostComponent).point;
    const value = el.injector.get(view);
    expect(value).not.toBe(el.injector.get(OPTIONS));
    expect(value.label).toBe('current');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('shares a remapped value across wrappers of the same module', async () => {
    const pages = new InjectionToken<Options[]>('pages');
    const source = new Options();
    const recipe = { provide: pages, useValue: source, multi: true };
    const first = { ngModule: TargetModule, providers: [recipe] };
    const second = { ngModule: TargetModule, providers: [recipe] };
    TestBed.configureTestingModule({ imports: [first, second] });
    const native = ngMocks.get(pages);
    expect(native.length).toBe(2);
    expect(native[0]).toBe(native[1]);
    TestBed.resetTestingModule();

    await MockBuilder().keep(first).keep(second).mock(PageComponent);
    const values = ngMocks.get(pages);
    expect(values.length).toBe(2);
    expect(values[0]).toBe(values[1]);
    expect(values[0].page).toBe(getMockedNgDefOf(PageComponent, 'c'));
    expect(source.page).toBe(PageComponent);
  });
});
