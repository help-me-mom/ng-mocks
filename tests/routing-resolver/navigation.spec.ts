import { Component, Injectable, InjectionToken } from '@angular/core';
import { RouterModule, ROUTES, Routes } from '@angular/router';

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

// View Engine copies provider arrays. A class instance preserves the menu entry's identity.
class MenuEntry {
  public readonly path = 'other';
  public readonly canActivate = [PageGuard];
  public readonly resolve = { page: PageResolver };
}

const PAGES = new InjectionToken<Routes>('pages');

describe('routing-resolver:navigation', () => {
  it('filters a route list supplied before the router and remaps the component', async () => {
    const pages = [
      {
        path: 'page',
        component: PageComponent,
        canActivate: [PageGuard],
        resolve: { page: PageResolver },
      },
    ];
    const routes = RouterModule.forChild(pages);
    await MockBuilder()
      .keep({
        ngModule: RouterModule,
        providers: [
          { provide: PAGES, useValue: pages },
          ...routes.providers!,
        ],
      })
      .mock(PageComponent)
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    const page = ngMocks.get(PAGES)[0];
    expect(route.canActivate).toEqual([]);
    expect(route.resolve).toEqual({});
    expect(page.canActivate).toEqual([]);
    expect(page.resolve).toEqual({});
    expect(page.component).toBe(route.component);
    expect(route.component).not.toBe(PageComponent);
    expect(pages[0].component).toBe(PageComponent);
    expect(pages[0].canActivate).toEqual([PageGuard]);
    expect(pages[0].resolve).toEqual({ page: PageResolver });
  });

  it('filters a route list supplied after the router without mutating the source', async () => {
    const pages = [
      {
        path: 'page',
        component: PageComponent,
        canActivate: [PageGuard],
        resolve: { page: PageResolver },
      },
    ];
    const routes = RouterModule.forChild(pages);
    await MockBuilder()
      .keep({
        ngModule: RouterModule,
        providers: [
          ...routes.providers!,
          { provide: PAGES, useValue: pages },
        ],
      })
      .keep(PageComponent)
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.canActivate).toEqual([]);
    expect(route.resolve).toEqual({});
    const page = ngMocks.get(PAGES)[0];
    expect(page.canActivate).toEqual([]);
    expect(page.resolve).toEqual({});
    expect(page).not.toBe(pages[0]);
    expect(pages[0].canActivate).toEqual([PageGuard]);
    expect(pages[0].resolve).toEqual({ page: PageResolver });
  });

  it('preserves menu entries in route data while filtering child routes', async () => {
    const menu = [new MenuEntry()];
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          {
            path: 'parent',
            data: { menu },
            children: [
              {
                path: 'child',
                component: PageComponent,
                canActivate: [PageGuard],
                resolve: { page: PageResolver },
              },
            ],
          },
        ]),
      )
      .keep(PageComponent)
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.children![0].canActivate).toEqual([]);
    expect(route.children![0].resolve).toEqual({});
    expect(route.data!['menu']).toEqual(menu);
    expect(route.data!['menu'][0]).toBe(menu[0]);
    expect(menu[0].canActivate).toEqual([PageGuard]);
    expect(menu[0].resolve).toEqual({ page: PageResolver });
  });
});
