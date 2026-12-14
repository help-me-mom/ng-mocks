import {
  Component,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';

import { getMockedNgDefOf, MockBuilder, ngMocks } from 'ng-mocks';

@Component({
  selector: 'module-provider-page',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class PageComponent {}

class Options {
  public page = PageComponent;
  public label = 'initial';
}

const OPTIONS = new InjectionToken<Options>('options');

describe('MockBuilder:module provider changes', () => {
  it('uses a hidden multi getter added after the first build', async () => {
    const pages = new InjectionToken<Options[]>('pages');
    const recipe = { provide: pages, useValue: new Options() };
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class MultiModule {}

    const builder = MockBuilder()
      .keep(MultiModule)
      .mock(PageComponent);
    builder.build();
    Object.defineProperty(recipe, 'multi', { get: () => true });
    await builder;

    const values = ngMocks.get(pages);
    expect(values.length).toBe(1);
    expect(values[0].page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('remaps a provider when its token is no longer excluded', async () => {
    const excluded = new InjectionToken<Options>('excluded');
    const recipe = { provide: excluded, useValue: new Options() };
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class ChangedTokenModule {}

    const builder = MockBuilder()
      .keep(ChangedTokenModule)
      .mock(PageComponent)
      .exclude(excluded);
    builder.build();
    recipe.provide = OPTIONS;
    await builder;

    expect(ngMocks.get(OPTIONS).page).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
    expect(recipe.useValue.page).toBe(PageComponent);
  });

  it('drops a factory when its token becomes excluded', async () => {
    const excluded = new InjectionToken<Options>('excluded');
    let calls = 0;
    const recipe = {
      provide: OPTIONS,
      useFactory: () => {
        calls += 1;
        return new Options();
      },
    };
    @NgModule({ providers: [recipe] })
    class FactoryModule {}

    const builder = MockBuilder()
      .keep(FactoryModule)
      .exclude(excluded);
    builder.build();
    recipe.provide = excluded;
    await builder;

    expect(ngMocks.findInstance(excluded, undefined)).toBeUndefined();
    expect(calls).toBe(0);
  });

  it('refreshes an inherited provider token getter after exclusion', async () => {
    const excluded = new InjectionToken<Options>('excluded');
    let token = excluded;
    class Recipe {
      public readonly useValue = new Options();

      public get provide(): InjectionToken<Options> {
        return token;
      }
    }

    @NgModule({
      declarations: [PageComponent],
      providers: [new Recipe()],
    })
    class InheritedTokenModule {}

    const builder = MockBuilder()
      .keep(InheritedTokenModule)
      .mock(PageComponent)
      .exclude(excluded);
    builder.build();
    token = OPTIONS;
    await builder;

    expect(ngMocks.get(OPTIONS).page).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
  });

  it('uses the current token of a forwarded module provider', async () => {
    const excluded = new InjectionToken<Options>('excluded');
    let token = excluded;
    const recipe = {
      provide: forwardRef(() => token),
      useValue: new Options(),
    };
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class ForwardedTokenModule {}

    const builder = MockBuilder()
      .keep(ForwardedTokenModule)
      .mock(PageComponent)
      .exclude(excluded);
    builder.build();
    token = OPTIONS;
    await builder;

    expect(ngMocks.get(OPTIONS).page).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
    expect(recipe.useValue.page).toBe(PageComponent);
  });

  it('uses the current recipe of a forwarded module provider', async () => {
    let recipe = { provide: OPTIONS, useValue: new Options() };
    @NgModule({
      declarations: [PageComponent],
      providers: [forwardRef(() => recipe)],
    })
    class ForwardedRecipeModule {}

    const builder = MockBuilder()
      .keep(ForwardedRecipeModule)
      .mock(PageComponent);
    builder.build();
    recipe = { provide: OPTIONS, useValue: new Options() };
    recipe.useValue.label = 'current';
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('current');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });

  it('refreshes a value whose proxy hides its descriptor', async () => {
    const recipe = new Proxy(
      { provide: OPTIONS, useValue: new Options() },
      {
        getOwnPropertyDescriptor: (target, key) =>
          key === 'useValue'
            ? undefined
            : Object.getOwnPropertyDescriptor(target, key),
      },
    );
    @NgModule({ declarations: [PageComponent], providers: [recipe] })
    class ProxyModule {}

    const builder = MockBuilder()
      .keep(ProxyModule)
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

  it('refreshes the provider list of an imported module', async () => {
    const providers = [{ provide: OPTIONS, useValue: new Options() }];
    @NgModule({ providers })
    class ChildModule {}
    @NgModule({ imports: [ChildModule] })
    class ParentModule {}

    const builder = MockBuilder()
      .keep(ParentModule)
      .mock(PageComponent);
    builder.build();
    providers[0] = { provide: OPTIONS, useValue: new Options() };
    providers[0].useValue.label = 'nested';
    await builder;

    const value = ngMocks.get(OPTIONS);
    expect(value.label).toBe('nested');
    expect(value.page).toBe(getMockedNgDefOf(PageComponent, 'c'));
  });
});
