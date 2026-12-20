import { Component, InjectionToken } from '@angular/core';
import { RouterModule, ROUTES } from '@angular/router';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Component({
  selector: 'route-getter-page',
  standalone: true,
  template: '',
})
class PageComponent {}

@Component({
  selector: 'route-getter-replacement',
  standalone: true,
  template: '',
})
class ReplacementComponent {}

/**
 * Route getters could return the original component or an excluded provider after registration.
 * The tests check the replacement and the filtered provider list on ROUTES while preserving
 * the source component and provider value.
 */
describe('routing-resolver:registration getters', () => {
  it('replaces the component selected by a route getter', async () => {
    const page = {
      path: 'page',
      get component() {
        return PageComponent;
      },
    };
    await MockBuilder()
      .keep(RouterModule.forChild([page]))
      .replace(PageComponent, ReplacementComponent);

    expect(ngMocks.get(ROUTES)[0][0].component).toBe(
      ReplacementComponent,
    );
    expect(page.component).toBe(PageComponent);
  });

  it('filters the provider list selected by a route getter', async () => {
    const token = new InjectionToken<string>('label');
    const providers = [{ provide: token, useValue: 'page' }];
    const page = {
      path: 'page',
      component: PageComponent,
      get providers() {
        return providers;
      },
    };
    await MockBuilder()
      .keep(RouterModule.forChild([page]))
      .exclude(token);

    expect(ngMocks.get(ROUTES)[0][0].providers).toEqual([]);
    expect(providers[0].useValue).toBe('page');
  });
});
