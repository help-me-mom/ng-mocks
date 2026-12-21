import { Component, Injectable, InjectionToken } from '@angular/core';
import { RouterModule, ROUTES, Routes } from '@angular/router';

import {
  MockBuilder,
  NG_MOCKS_GUARDS,
  NG_MOCKS_RESOLVERS,
  ngMocks,
} from 'ng-mocks';

@Component({ template: '', ['standalone' as never]: false })
class PageComponent {}

@Injectable()
class PageGuard {
  public canActivate() {
    return false;
  }
}

@Injectable()
class PageResolver {
  public resolve() {
    return 'page';
  }
}

const PAGES = new InjectionToken<Routes>('pages');

/**
 * Navigation getters could bypass exclusions when the router and a navigation token shared pages.
 * The tests vary registration order and follow guards, resolvers and components into child routes.
 * Menu getters stay lazy and a resolver map used as parent data keeps its original entries.
 */
describe('routing-resolver:navigation getters', () => {
  it('filters guard and resolver getters when navigation is registered first', async () => {
    const guards = [PageGuard];
    const resolve = { page: PageResolver };
    const pages = [
      {
        path: 'page',
        component: PageComponent,
        get canActivate() {
          return guards;
        },
        get resolve() {
          return resolve;
        },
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

  it('remaps components and resolver entries when navigation is registered last', async () => {
    const pages = [
      {
        path: 'page',
        get component() {
          return PageComponent;
        },
        resolve: {
          get page() {
            return PageResolver;
          },
        },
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
      .mock(PageComponent)
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    const page = ngMocks.get(PAGES)[0];
    expect(route.resolve).toEqual({});
    expect(page.resolve).toEqual({});
    expect(page.component).toBe(route.component);
    expect(route.component).not.toBe(PageComponent);
    expect(pages[0].component).toBe(PageComponent);
    expect(pages[0].resolve.page).toBe(PageResolver);
  });

  it('updates independent child guards without evaluating menu data during a build', async () => {
    let active = true;
    let reads = 0;
    const child = {
      path: 'page',
      component: PageComponent,
      get canActivate() {
        return active ? [PageGuard] : [];
      },
      get data() {
        reads += 1;
        return { label: 'Page' };
      },
    };
    const pages = [{ path: '', children: [child] }];
    const builder = MockBuilder(PageComponent)
      .keep({
        ngModule: RouterModule,
        providers: [{ provide: PAGES, useValue: pages }],
      })
      .exclude(NG_MOCKS_GUARDS);

    active = false;
    builder.build();
    active = true;
    builder.build();
    expect(reads).toBe(0);
    await builder;
    const page = ngMocks.get(PAGES)[0].children![0];
    expect(page.canActivate).toEqual([]);
    expect(child.canActivate).toEqual([PageGuard]);
    expect(page.data).toEqual({ label: 'Page' });
  });

  it('follows a navigation children getter and leaves menu-only fields lazy', async () => {
    let reads = 0;
    const child = {
      matcher: () => null,
      component: PageComponent,
      get canActivate() {
        return [PageGuard];
      },
      get title() {
        reads += 1;
        return 'Page';
      },
      get providers() {
        reads += 1;
        return [PageResolver];
      },
    };
    const pages = [
      {
        path: '',
        get children() {
          return [child];
        },
      },
    ];
    const builder = MockBuilder(PageComponent)
      .keep({
        ngModule: RouterModule,
        providers: [{ provide: PAGES, useValue: pages }],
      })
      .exclude(NG_MOCKS_GUARDS);

    builder.build();
    expect(reads).toBe(0);
    await builder;
    expect(ngMocks.get(PAGES)[0].children![0].canActivate).toEqual(
      [],
    );
    expect(child.canActivate).toEqual([PageGuard]);
  });

  it('filters a child resolver map referenced first by the parent data', async () => {
    const resolve = {
      get page() {
        return PageResolver;
      },
    };
    const children = [
      { path: 'page', component: PageComponent, resolve },
    ];
    const pages = [{ path: '', data: { resolve }, children }];

    await MockBuilder(PageComponent)
      .keep({
        ngModule: RouterModule,
        providers: [{ provide: PAGES, useValue: pages }],
      })
      .exclude(NG_MOCKS_RESOLVERS);

    const parent = ngMocks.get(PAGES)[0];
    expect(parent.children![0].resolve).toEqual({});
    expect(parent.data!['resolve'].page).toBe(PageResolver);
    expect(resolve.page).toBe(PageResolver);
  });

  it('keeps parent data after filtering the same child resolver map', async () => {
    const resolve = {
      get page() {
        return PageResolver;
      },
    };
    const children = [
      { path: 'page', component: PageComponent, resolve },
    ];
    const pages = [{ path: '', children, data: { resolve } }];

    await MockBuilder(PageComponent)
      .keep({
        ngModule: RouterModule,
        providers: [{ provide: PAGES, useValue: pages }],
      })
      .exclude(NG_MOCKS_RESOLVERS);

    const parent = ngMocks.get(PAGES)[0];
    expect(parent.children![0].resolve).toEqual({});
    expect(parent.data!['resolve'].page).toBe(PageResolver);
    expect(resolve.page).toBe(PageResolver);
  });
});
