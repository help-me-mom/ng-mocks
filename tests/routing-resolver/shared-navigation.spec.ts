import { Component, Injectable, InjectionToken } from '@angular/core';
import { RouterModule, ROUTES } from '@angular/router';

import {
  MockBuilder,
  NG_MOCKS_GUARDS,
  NG_MOCKS_RESOLVERS,
  ngMocks,
} from 'ng-mocks';

@Component({
  ['standalone' as never]: false,
  template: '',
})
class PageComponent {}

@Injectable()
class PageGuard {
  public canActivate() {
    return true;
  }
}

@Injectable()
class PageResolver {
  public resolve() {
    return 'page';
  }
}

const pages = [
  {
    path: 'page',
    component: PageComponent,
    canActivate: [PageGuard],
    resolve: { page: PageResolver },
  },
];
const menu = {
  path: 'menu',
  component: PageComponent,
  data: { menu: pages },
};

/**
 * Filtering shared pages for the router could also strip providers, guards or resolvers from a menu.
 * The tests vary registration order and keep ordinary menu metadata alongside the mocked component.
 * Within one route, its data menu and child routes must reflect the same exclusions.
 */
describe('routing-resolver:shared navigation', () => {
  it('leaves a list of providers in ordinary navigation data intact', async () => {
    const config = {
      providers: [PageResolver],
      component: PageComponent,
    };
    const token = new InjectionToken<typeof config>('navigation');
    await MockBuilder()
      .keep({
        ngModule: RouterModule,
        providers: [{ provide: token, useValue: config }],
      })
      .mock(PageComponent)
      .mock(PageResolver);

    const page = ngMocks.get(token);
    expect(page.component).not.toBe(PageComponent);
    expect(page.providers).toEqual([PageResolver]);
    expect(config.component).toBe(PageComponent);
  });

  it('filters routes even when a menu has already referenced the same pages', async () => {
    await MockBuilder()
      .keep(RouterModule.forChild([menu]))
      .keep(RouterModule.forChild(pages))
      .mock(PageComponent)
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    const routes = ngMocks.get(ROUTES);
    const page = routes[0][0].data!['menu'][0];
    const route = routes[1][0];
    expect(route.canActivate).toEqual([]);
    expect(route.resolve).toEqual({});
    expect(page.canActivate).toEqual([PageGuard]);
    expect(page.resolve).toEqual({ page: PageResolver });
    expect(page.component).toBe(route.component);
    expect(route.component).not.toBe(PageComponent);
    expect(pages[0].component).toBe(PageComponent);
  });

  it('preserves menu metadata when the route is registered first', async () => {
    await MockBuilder()
      .keep(RouterModule.forChild(pages))
      .keep(RouterModule.forChild([menu]))
      .mock(PageComponent)
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    const routes = ngMocks.get(ROUTES);
    const route = routes[0][0];
    const page = routes[1][0].data!['menu'][0];
    expect(route.canActivate).toEqual([]);
    expect(route.resolve).toEqual({});
    expect(page.canActivate).toEqual([PageGuard]);
    expect(page.resolve).toEqual({ page: PageResolver });
    expect(page.component).toBe(route.component);
    expect(route.component).not.toBe(PageComponent);
  });

  it('keeps the menu and children linked within one route registration', async () => {
    await MockBuilder()
      .keep(RouterModule.forChild([{ ...menu, children: pages }]))
      .keep(PageComponent)
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.children![0].canActivate).toEqual([]);
    expect(route.children![0].resolve).toEqual({});
    expect(route.data!['menu'][0].canActivate).toEqual([]);
    expect(route.data!['menu'][0].resolve).toEqual({});
    expect(pages[0].component).toBe(PageComponent);
    expect(pages[0].canActivate).toEqual([PageGuard]);
    expect(pages[0].resolve).toEqual({ page: PageResolver });
  });
});
