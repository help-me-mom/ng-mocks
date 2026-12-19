import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  importProvidersFrom,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ResolveFn,
  RouterModule,
  ROUTES,
  Routes,
} from '@angular/router';

import { MockBuilder, NG_MOCKS_RESOLVERS, ngMocks } from 'ng-mocks';

@Component({ standalone: true, template: '' })
class PageComponent {}

@Injectable()
class TitleResolver {
  public resolve(): string {
    return 'title';
  }
}

const resolveTitle: ResolveFn<string> = () => 'page';

@Injectable({ providedIn: 'root' })
class PageService {
  public load() {
    return 'original';
  }
}

const menuEntries = [
  { path: '/docs', title: resolveTitle, children: [] },
];
const MENU = new InjectionToken<typeof menuEntries>('menu');
const PAGES = new InjectionToken<Routes>('pages');

@NgModule({ providers: [{ provide: MENU, useValue: menuEntries }] })
class MenuModule {}

describe('routing-resolver:title', () => {
  it('preserves an alias to the root service after excluding a route registration', async () => {
    const alias = new InjectionToken<PageService>('alias');
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [
          PageService,
          { provide: alias, useExisting: PageService },
        ],
      },
    ]);
    await MockBuilder().keep(routes).exclude(PageService);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(alias)).toBe(TestBed.inject(PageService));
    } finally {
      injector.destroy();
    }
  });

  it('preserves route factory dependencies when the parent supplies the excluded service', async () => {
    const alias = new InjectionToken<PageService>('alias');
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [
          PageService,
          {
            provide: alias,
            useFactory: (service: PageService) => service,
            deps: [PageService],
          },
        ],
      },
    ]);
    await MockBuilder().keep(routes).exclude(PageService);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(alias)).toBe(TestBed.inject(PageService));
    } finally {
      injector.destroy();
    }
  });

  it('updates a mocked route provider when its multi flag changes', async () => {
    const label = new InjectionToken<string | string[]>('label');
    const provider = {
      provide: label,
      useValue: 'real',
      multi: false,
    };
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [provider],
      },
    ]);
    const builder = MockBuilder(routes, []).mock(label, 'mock');
    const first = builder.build();
    expect(builder.build().imports![0]).toBe(first.imports![0]);

    provider.multi = true;
    await builder;
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(label)).toEqual(['mock']);
      expect(provider.useValue).toBe('real');
    } finally {
      injector.destroy();
    }
  });

  it('restores a route recipe after its excluded token changes', async () => {
    const removed = new InjectionToken<string>('removed');
    const current = new InjectionToken<string>('current');
    const provider = { provide: removed, useValue: 'label' };
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [provider],
      },
    ]);
    const builder = MockBuilder().keep(routes).exclude(removed);
    builder.build();

    provider.provide = current;
    await builder;
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.providers).toEqual([provider]);
  });

  it('keeps the multi registrations in the route injector when mocking their token', async () => {
    const labels = new InjectionToken<Array<string | undefined>>(
      'labels',
    );
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [
          { provide: labels, useValue: 'first', multi: true },
          { provide: labels, useValue: 'second', multi: true },
        ],
      },
    ]);
    await MockBuilder(routes, []).mock(labels);
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(labels)).toEqual([undefined, undefined]);
      expect(TestBed.inject(labels, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('applies the mock to providers imported into the route injector', async () => {
    const imported = importProvidersFrom({
      ngModule: MenuModule,
      providers: [TitleResolver],
    });
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [imported],
        title: TitleResolver,
      },
    ]);
    await MockBuilder(routes, []).mock(TitleResolver, {
      resolve: () => 'mock',
    });
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(TitleResolver).resolve()).toBe('mock');
      expect(injector.get(MENU)).toBe(menuEntries);
      expect(TestBed.inject(TitleResolver, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('applies a mock inside a nested route provider list', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [
          [{ provide: TitleResolver, useClass: TitleResolver }],
        ],
        title: TitleResolver,
      },
    ]);
    await MockBuilder(routes, []).mock(TitleResolver, {
      resolve: () => 'mock',
    });
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(injector.get(TitleResolver).resolve()).toBe('mock');
      expect(TestBed.inject(TitleResolver, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('keeps the requested root mock when the route has its own service', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [PageService],
      },
    ]);
    await MockBuilder(routes, []).mock(PageService, {
      load: () => 'mock',
    });
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      const root = TestBed.inject(PageService);
      const local = injector.get(PageService);
      expect(root.load()).toBe('mock');
      expect(local.load()).toBe('mock');
      expect(local).not.toBe(root);
    } finally {
      injector.destroy();
    }
  });

  it('replaces an explicit route provider without rewriting the resolver reference', async () => {
    const provider = {
      provide: TitleResolver,
      useClass: TitleResolver,
    };
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [provider],
        resolve: { page: TitleResolver },
      },
    ]);
    await MockBuilder(routes, []).mock(TitleResolver, {
      resolve: () => 'mock',
    });
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(route.resolve).toEqual({ page: TitleResolver });
      expect(injector.get(TitleResolver).resolve()).toBe('mock');
      expect(provider.useClass).toBe(TitleResolver);
    } finally {
      injector.destroy();
    }
  });

  it('uses the global resolver mock only inside the route injector', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [TitleResolver],
        title: TitleResolver,
      },
    ]);
    ngMocks.globalMock(TitleResolver);
    ngMocks.defaultMock(TitleResolver, () => ({
      resolve: () => 'mock',
    }));
    try {
      await MockBuilder(routes, []);
      const route = ngMocks.get(ROUTES)[0][0];
      const injector = createEnvironmentInjector(
        route.providers!,
        TestBed.inject(EnvironmentInjector),
      );
      try {
        expect(route.title).toBe(TitleResolver);
        expect(injector.get(TitleResolver).resolve()).toBe('mock');
        expect(TestBed.inject(TitleResolver, null)).toBeNull();
      } finally {
        injector.destroy();
      }
    } finally {
      ngMocks.globalWipe(TitleResolver);
    }
  });

  it('keeps the original route resolver over a global service mock', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [TitleResolver],
      },
    ]);
    ngMocks.globalMock(TitleResolver);
    try {
      await MockBuilder(routes, []).keep(TitleResolver);
      const route = ngMocks.get(ROUTES)[0][0];
      const injector = createEnvironmentInjector(
        route.providers!,
        TestBed.inject(EnvironmentInjector),
      );
      try {
        expect(injector.get(TitleResolver).resolve()).toBe('title');
        expect(TestBed.inject(TitleResolver, null)).toBeNull();
      } finally {
        injector.destroy();
      }
    } finally {
      ngMocks.globalWipe(TitleResolver);
    }
  });

  it('applies an explicit resolver mock inside the route injector', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [TitleResolver],
        title: TitleResolver,
      },
    ]);
    await MockBuilder(routes, []).mock(TitleResolver, {
      resolve: () => 'mock',
    });
    const route = ngMocks.get(ROUTES)[0][0];
    const injector = createEnvironmentInjector(
      route.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(route.title).toBe(TitleResolver);
      expect(injector.get(TitleResolver).resolve()).toBe('mock');
      expect(TestBed.inject(TitleResolver, null)).toBeNull();
    } finally {
      injector.destroy();
    }
  });

  it('removes an excluded resolver recipe without leaving an invalid route provider', async () => {
    const source = {
      provide: TitleResolver,
      useClass: TitleResolver,
    };
    const other = { provide: MENU, useValue: menuEntries };
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [source, other],
        resolve: { title: TitleResolver },
      },
    ]);
    await MockBuilder().keep(routes).exclude(TitleResolver);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.resolve).toEqual({});
    expect(route.providers).toEqual([other]);
    expect(source.provide).toBe(TitleResolver);
    expect(source.useClass).toBe(TitleResolver);
  });

  it('keeps a title resolver provided on the route without promoting it to TestBed', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        providers: [TitleResolver],
        title: TitleResolver,
      },
    ]);
    await MockBuilder(routes, [])
      .exclude(NG_MOCKS_RESOLVERS)
      .keep(TitleResolver);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.title).toBe(TitleResolver);
    expect(route.providers).toEqual([TitleResolver]);
    expect(TestBed.inject(TitleResolver, null)).toBeNull();
  });

  it('keeps a child resolver that uses a provider from its parent route', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'parent',
        providers: [
          { provide: TitleResolver, useClass: TitleResolver },
        ],
        children: [
          {
            path: 'page',
            component: PageComponent,
            resolve: { title: TitleResolver },
          },
        ],
      },
    ]);
    await MockBuilder(routes, [])
      .exclude(NG_MOCKS_RESOLVERS)
      .keep(TitleResolver);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.children![0].resolve).toEqual({
      title: TitleResolver,
    });
    expect(TestBed.inject(TitleResolver, null)).toBeNull();
  });

  it('excludes the title resolver when a navigation provider uses the same pages first', async () => {
    const pages = [
      { path: 'page', component: PageComponent, title: resolveTitle },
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
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.title).toBeUndefined();
    expect(ngMocks.get(PAGES)[0].title).toBe(resolveTitle);
    expect(ngMocks.get(PAGES)[0].component).toBe(route.component);
    expect(route.component).not.toBe(PageComponent);
    expect(pages[0].title).toBe(resolveTitle);
  });

  it('preserves the navigation title when the router uses the same pages first', async () => {
    const pages = [
      { path: 'page', component: PageComponent, title: resolveTitle },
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
    expect(route.title).toBeUndefined();
    expect(ngMocks.get(PAGES)[0].title).toBe(resolveTitle);
    expect(ngMocks.get(PAGES)[0].component).toBe(route.component);
    expect(route.component).not.toBe(PageComponent);
    expect(pages[0].title).toBe(resolveTitle);
  });

  it('filters a child route shared with navigation data before its children list', async () => {
    const children = [
      {
        path: 'child',
        component: PageComponent,
        title: resolveTitle,
      },
    ];
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          { path: 'parent', data: { menu: children }, children },
        ]),
      )
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.children![0].title).toBeUndefined();
    expect(route.data!['menu']).toBe(route.children);
    expect(children[0].title).toBe(resolveTitle);
  });

  it('retains the titles of entries in a menu provider', async () => {
    await MockBuilder(MenuModule).exclude(NG_MOCKS_RESOLVERS);
    expect(ngMocks.get(MENU)).toBe(menuEntries);
    expect(ngMocks.get(MENU)[0].title).toBe(resolveTitle);
  });

  it('retains the titles of menu entries with children inside route data', async () => {
    const menu = [
      { path: '/docs', title: resolveTitle, children: [] },
    ];
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          {
            path: 'page',
            component: PageComponent,
            title: resolveTitle,
            data: { menu },
          },
        ]),
      )
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.title).toBeUndefined();
    expect(route.data).toEqual({
      menu: [{ path: '/docs', title: resolveTitle, children: [] }],
    });
  });

  it('preserves a title callback in breadcrumb data with its own path', async () => {
    const breadcrumb = { path: '/docs', title: resolveTitle };
    const data = { breadcrumb };
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          {
            path: 'page',
            component: PageComponent,
            title: resolveTitle,
            data,
          },
        ]),
      )
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.title).toBeUndefined();
    expect(route.data).toEqual({
      breadcrumb: { path: '/docs', title: resolveTitle },
    });
  });

  it('excludes a dynamic title without changing the route or its data', async () => {
    const page = {
      path: 'page',
      component: PageComponent,
      title: resolveTitle,
      data: { title: resolveTitle },
    };
    await MockBuilder()
      .keep(RouterModule.forChild([page]))
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.title).toBeUndefined();
    expect(route.data).toEqual({ title: resolveTitle });
    expect(page.title).toBe(resolveTitle);
  });

  it('preserves the static title and removes the child title resolver', async () => {
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          {
            path: 'parent',
            title: 'Parent',
            children: [
              {
                path: 'child',
                component: PageComponent,
                title: TitleResolver,
              },
            ],
          },
        ]),
      )
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.title).toBe('Parent');
    expect(route.children![0].title).toBeUndefined();
  });

  it('excludes a title resolver on a route with a custom matcher', async () => {
    const matcher = () => ({ consumed: [] });
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          { matcher, component: PageComponent, title: resolveTitle },
        ]),
      )
      .exclude(NG_MOCKS_RESOLVERS);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.matcher).toBe(matcher);
    expect(route.title).toBeUndefined();
  });

  it('keeps only the selected title resolver in strict mode', async () => {
    const routes = RouterModule.forChild([
      {
        path: 'page',
        component: PageComponent,
        resolve: { other: () => 'other' },
        title: resolveTitle,
      },
    ]);
    await MockBuilder(routes, [])
      .exclude(NG_MOCKS_RESOLVERS)
      .keep(resolveTitle);
    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.title).toBe(resolveTitle);
    expect(route.resolve).toEqual({});
  });
});
