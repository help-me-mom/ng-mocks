import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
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

/**
 * A copied route provider cannot read private fields through getters bound to the copy.
 * The test replaces the component value while the original instance supplies the token and multi flag.
 * The source provider must still point to the original component.
 */
describe('routing-resolver:private recipe', () => {
  it('reads the token and multi flag on the original provider instance', async () => {
    const widgets = new InjectionToken<Array<typeof PageComponent>>(
      'widgets',
    );
    class WidgetProvider {
      readonly #config = { provide: widgets, multi: true };
      readonly useValue = PageComponent;

      public get provide() {
        return this.#config.provide;
      }

      public get multi() {
        return this.#config.multi;
      }
    }

    const recipe = new WidgetProvider();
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
      expect(injector.get(widgets)).toEqual([ReplacementComponent]);
      expect(recipe.useValue).toBe(PageComponent);
    } finally {
      injector.destroy();
    }
  });
});
