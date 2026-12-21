import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  forwardRef,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterModule, ROUTES } from '@angular/router';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Component({ selector: 'route-page', standalone: true, template: '' })
class PageComponent {}

@Component({
  selector: 'replacement-page',
  standalone: true,
  template: '',
})
class ReplacementComponent {}

const WIDGET = new InjectionToken<typeof PageComponent>('widget');

/**
 * Replacing a route component could change its injection token or leave a stale class in a local value.
 * The tests distinguish provider keys from values and refresh forwarded and inherited values on reuse.
 * Multi providers keep Angular's instance sharing. Unchanged forward references stay intact.
 * Excluded provider values must never be read.
 */
describe('routing-resolver:value tokens', () => {
  it('preserves Angular multi provider identity across a forward reference', async () => {
    const widgets = new InjectionToken<
      Array<{ page: typeof PageComponent }>
    >('widgets');
    const recipe = {
      provide: widgets,
      multi: true,
      get useValue() {
        return { page: PageComponent };
      },
    };
    const providers = [recipe, forwardRef(() => recipe)];
    const native = createEnvironmentInjector(
      providers,
      TestBed.inject(EnvironmentInjector),
    );
    const original = native.get(widgets);
    native.destroy();
    TestBed.resetTestingModule();

    const routes = RouterModule.forChild([
      { path: 'page', component: PageComponent, providers },
    ]);
    await MockBuilder()
      .keep(routes)
      .replace(PageComponent, ReplacementComponent);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const values = injector.get(widgets);
      expect(values.length).toBe(2);
      expect(values[0].page).toBe(ReplacementComponent);
      expect(values[1].page).toBe(ReplacementComponent);
      expect(values[0] === values[1]).toBe(
        original[0] === original[1],
      );
    } finally {
      injector.destroy();
    }
  });

  it('retains the original forward reference when only another provider changes', async () => {
    const label = new InjectionToken<string>('label');
    const recipe = { provide: label, useValue: 'page' };
    const reference = forwardRef(() => recipe);
    const providers = [
      reference,
      { provide: WIDGET, useValue: PageComponent },
    ];
    const routes = RouterModule.forChild([
      { path: 'page', component: PageComponent, providers },
    ]);
    await MockBuilder()
      .keep(routes)
      .replace(PageComponent, ReplacementComponent);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.providers![0]).toBe(reference);
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(label)).toBe('page');
      expect(injector.get(WIDGET)).toBe(ReplacementComponent);
    } finally {
      injector.destroy();
    }
  });

  it('restores separate forward references to the same unchanged multi provider', async () => {
    const labels = new InjectionToken<string[]>('labels');
    const recipe = { provide: labels, useValue: 'page', multi: true };
    const first = forwardRef(() => recipe);
    const second = forwardRef(() => recipe);
    const providers = [
      first,
      second,
      { provide: WIDGET, useValue: PageComponent },
    ];
    const routes = RouterModule.forChild([
      { path: 'page', component: PageComponent, providers },
    ]);
    await MockBuilder()
      .keep(routes)
      .replace(PageComponent, ReplacementComponent);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.providers![0]).toBe(first);
    expect(route.providers![1]).toBe(second);
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(labels)).toEqual(['page', 'page']);
      expect(injector.get(WIDGET)).toBe(ReplacementComponent);
    } finally {
      injector.destroy();
    }
  });

  it('does not read the value of an excluded route provider', async () => {
    let reads = 0;
    const recipe = {
      provide: WIDGET,
      get useValue() {
        reads += 1;
        return PageComponent;
      },
    };
    const routes = RouterModule.forChild([
      { path: 'page', component: PageComponent, providers: [recipe] },
    ]);
    await MockBuilder().keep(routes).exclude(WIDGET);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.providers).toEqual([]);
    expect(reads).toBe(0);
  });

  it('updates a local value getter without reading other provider fields', async () => {
    let reads = 0;
    const recipe = {
      provide: WIDGET,
      get useValue() {
        return PageComponent;
      },
      get description() {
        reads += 1;
        return 'label';
      },
    };
    const routes = RouterModule.forChild([
      { path: 'page', component: PageComponent, providers: [recipe] },
    ]);
    await MockBuilder()
      .keep(routes)
      .replace(PageComponent, ReplacementComponent);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(WIDGET)).toBe(ReplacementComponent);
      expect(recipe.useValue).toBe(PageComponent);
      expect(reads).toBe(0);
    } finally {
      injector.destroy();
    }
  });

  it('refreshes an inherited value when the same builder is used again', async () => {
    let widget = ReplacementComponent;
    class WidgetProvider {
      readonly provide = WIDGET;
      get useValue() {
        return widget;
      }
    }
    const recipe = new WidgetProvider();
    const routes = RouterModule.forChild([
      { path: 'page', component: PageComponent, providers: [recipe] },
    ]);
    const builder = MockBuilder()
      .keep(routes)
      .replace(PageComponent, ReplacementComponent);
    builder.build();
    widget = PageComponent;
    await builder;
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(WIDGET)).toBe(ReplacementComponent);
      expect(recipe.useValue).toBe(PageComponent);
    } finally {
      injector.destroy();
    }
  });

  it('updates the local component value inside a forwarded provider', async () => {
    const recipe = { provide: WIDGET, useValue: PageComponent };
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [forwardRef(() => recipe)],
      },
    ]);
    await MockBuilder()
      .keep(routes)
      .replace(PageComponent, ReplacementComponent);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.component).toBe(ReplacementComponent);
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(WIDGET)).toBe(ReplacementComponent);
      expect(recipe.useValue).toBe(PageComponent);
      expect(TestBed.inject(WIDGET, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('refreshes a class reference used only in a local provider', async () => {
    const providers = [{ provide: WIDGET, useValue: PageComponent }];
    const routes = RouterModule.forChild([
      { path: 'page', component: ReplacementComponent, providers },
    ]);
    const builder = MockBuilder().keep(routes);
    builder.build();
    ngMocks.globalReplace(PageComponent, ReplacementComponent);
    try {
      await builder;
      const route = ngMocks.get(ROUTES)[0][0];
      const injector = createEnvironmentInjector(
        route.providers!,
        TestBed.inject(EnvironmentInjector),
      );
      try {
        expect(injector.get(WIDGET)).toBe(ReplacementComponent);
        expect(providers[0].useValue).toBe(PageComponent);
      } finally {
        injector.destroy();
      }
    } finally {
      ngMocks.globalWipe(PageComponent);
    }
  });

  it('keeps the original DI key when replacing the component reference', async () => {
    const supplied = new PageComponent();
    const providers = [
      { provide: PageComponent, useValue: supplied },
      { provide: WIDGET, useValue: PageComponent },
    ];
    const routes = RouterModule.forChild([
      { path: 'page', component: PageComponent, providers },
    ]);
    await MockBuilder()
      .keep(routes)
      .replace(PageComponent, ReplacementComponent);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.component).toBe(ReplacementComponent);
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(PageComponent, null)).toBe(supplied);
      expect(injector.get(ReplacementComponent, null)).toBeNull();
      expect(injector.get(WIDGET)).toBe(ReplacementComponent);
      expect(providers[1].useValue).toBe(PageComponent);
    } finally {
      injector.destroy();
    }
  });

  it('keeps a bare injectable class under the original route token', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [PageComponent],
      },
    ]);
    await MockBuilder()
      .keep(routes)
      .replace(PageComponent, ReplacementComponent);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.component).toBe(ReplacementComponent);
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(
        injector.get(PageComponent, null) instanceof PageComponent,
      ).toBe(true);
      expect(injector.get(ReplacementComponent, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('retains the same class value as a module provider when excluding the declaration', async () => {
    const parent = new InjectionToken<typeof PageComponent>('parent');
    const provider = { provide: WIDGET, useValue: PageComponent };
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: ReplacementComponent,
        providers: [provider],
      },
    ]);
    await MockBuilder()
      .keep(routes)
      .provide({ provide: parent, useValue: PageComponent })
      .exclude(PageComponent);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(WIDGET)).toBe(ngMocks.get(parent));
      expect(injector.get(WIDGET)).toBe(PageComponent);
      expect(provider.useValue).toBe(PageComponent);
    } finally {
      injector.destroy();
    }
  });
});
