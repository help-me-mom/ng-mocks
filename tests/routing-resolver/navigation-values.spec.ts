import {
  Component,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { Route, RouterModule, ROUTES, Routes } from '@angular/router';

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
const MENU = new InjectionToken<{ items: Routes }>('menu');

/**
 * A menu could reference a route before its guards, resolvers and component were updated.
 * The tests register individual routes and lists in different orders and keep paths and matchers lazy.
 * They also protect file system paths and absolute menu links from route filtering.
 */
describe('routing-resolver:navigation values', () => {
  it('filters a route list referenced first through a menu', async () => {
    const pages = [
      {
        path: 'page',
        component: PageComponent,
        get canActivate() {
          return [PageGuard];
        },
      },
    ];

    await MockBuilder()
      .keep({
        ngModule: RouterModule,
        providers: [
          { provide: MENU, useValue: { items: pages } },
          { provide: PAGES, useValue: pages },
        ],
      })
      .mock(PageComponent)
      .exclude(NG_MOCKS_GUARDS);

    const page = ngMocks.get(PAGES)[0];
    const item = ngMocks.get(MENU).items[0];
    expect(page.canActivate).toEqual([]);
    expect(item.canActivate).toEqual([]);
    expect(item.component).toBe(page.component);
    expect(page.component).not.toBe(PageComponent);
    expect(pages[0].canActivate).toEqual([PageGuard]);
  });

  it('shares the filtered route with a menu registered later', async () => {
    const pages = [
      {
        path: 'page',
        component: PageComponent,
        get canActivate() {
          return [PageGuard];
        },
      },
    ];

    await MockBuilder()
      .keep({
        ngModule: RouterModule,
        providers: [
          { provide: PAGES, useValue: pages },
          { provide: MENU, useValue: { items: pages } },
        ],
      })
      .mock(PageComponent)
      .exclude(NG_MOCKS_GUARDS);

    const page = ngMocks.get(PAGES)[0];
    const item = ngMocks.get(MENU).items[0];
    expect(page.canActivate).toEqual([]);
    expect(item.canActivate).toEqual([]);
    expect(item.component).toBe(page.component);
    expect(page.component).not.toBe(PageComponent);
    expect(pages[0].canActivate).toEqual([PageGuard]);
  });

  it('filters a single route shared with a router registration', async () => {
    const PAGE = new InjectionToken<Route>('page');
    const page = {
      path: 'page',
      component: PageComponent,
      get canActivate() {
        return [PageGuard];
      },
      get resolve() {
        return { page: PageResolver };
      },
    };
    const routes = RouterModule.forChild([page]);

    await MockBuilder()
      .keep({
        ngModule: RouterModule,
        providers: [
          { provide: PAGE, useValue: page },
          ...routes.providers!,
        ],
      })
      .mock(PageComponent)
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    const selected = ngMocks.get(PAGE);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(selected.canActivate).toEqual([]);
    expect(selected.resolve).toEqual({});
    expect(selected.component).toBe(route.component);
    expect(route.component).not.toBe(PageComponent);
    expect(page.canActivate).toEqual([PageGuard]);
    expect(page.resolve).toEqual({ page: PageResolver });
  });

  it('does not load the children of file system paths', () => {
    let reads = 0;
    class Folder {
      public path = '/docs';

      public get children(): Folder[] {
        reads += 1;
        return [];
      }
    }
    const TREE = new InjectionToken<Folder[]>('tree');
    @NgModule({})
    class FilesModule {}

    MockBuilder()
      .keep({
        ngModule: FilesModule,
        providers: [{ provide: TREE, useValue: [new Folder()] }],
      })
      .build();

    expect(reads).toBe(0);
  });

  it('keeps the title of an absolute menu link lazy on an unnamed multi token', () => {
    let reads = 0;
    const items = [
      {
        path: '/docs',
        children: [],
        get title() {
          reads += 1;
          return 'Docs';
        },
      },
    ];
    const links = new InjectionToken<Array<typeof items>>('');
    @NgModule({
      providers: [{ provide: links, useValue: items, multi: true }],
    })
    class LazyLinksModule {}

    MockBuilder().keep(LazyLinksModule).build();

    expect(reads).toBe(0);
  });

  it('keeps permissions and labels on absolute menu links', async () => {
    const items = [
      {
        path: '/docs',
        children: [],
        canActivate: ['administrator'],
        resolve: { status: 'active' },
      },
    ];
    const links = new InjectionToken<typeof items>('menu');
    @NgModule({
      providers: [{ provide: links, useValue: items }],
    })
    class LinksModule {}

    await MockBuilder()
      .keep(LinksModule)
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    const link = ngMocks.get(links)[0];
    expect(link.canActivate).toEqual(['administrator']);
    expect(link.resolve).toEqual({ status: 'active' });
  });

  it('filters a route with a localized path without reading the path during setup', async () => {
    let reads = 0;
    const page = {
      get path() {
        reads += 1;
        return 'page';
      },
      component: PageComponent,
      get canActivate() {
        return [PageGuard];
      },
      get resolve() {
        return { page: PageResolver };
      },
    };
    const pages = [page];
    const routes = RouterModule.forChild(pages);
    const builder = MockBuilder(PageComponent)
      .keep({
        ngModule: RouterModule,
        providers: [
          { provide: PAGES, useValue: pages },
          ...routes.providers!,
        ],
      })
      .exclude(NG_MOCKS_GUARDS)
      .exclude(NG_MOCKS_RESOLVERS);

    builder.build();
    expect(reads).toBe(0);
    await builder;
    const selected = ngMocks.get(PAGES)[0];
    expect(selected.canActivate).toEqual([]);
    expect(selected.resolve).toEqual({});
    expect(selected.path).toBe('page');
    expect(page.canActivate).toEqual([PageGuard]);
    expect(page.resolve).toEqual({ page: PageResolver });
  });

  it('keeps a custom matcher lazy while filtering navigation guards', async () => {
    let reads = 0;
    const matcher = () => null;
    const page = {
      get matcher() {
        reads += 1;
        return matcher;
      },
      component: PageComponent,
      get canActivate() {
        return [PageGuard];
      },
    };
    const builder = MockBuilder(PageComponent)
      .keep({
        ngModule: RouterModule,
        providers: [{ provide: PAGES, useValue: [page] }],
      })
      .exclude(NG_MOCKS_GUARDS);

    builder.build();
    expect(reads).toBe(0);
    await builder;
    const selected = ngMocks.get(PAGES)[0];
    expect(selected.canActivate).toEqual([]);
    expect(selected.matcher).toBe(matcher);
    expect(page.canActivate).toEqual([PageGuard]);
  });
});
