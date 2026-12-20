import {
  Component,
  createEnvironmentInjector,
  EnvironmentInjector,
  Injectable,
  InjectionToken,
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
class PageService {
  public load() {
    return 'original';
  }
}

const resolveTitle: ResolveFn<string> = () => 'page';

/**
 * Excluding a title resolver or mocking a route provider could break links from menus to child tabs.
 * The tests follow shared tabs through route data and injected menus in either field order.
 * Changes must stay within the router registration and leave the source pages intact.
 */
describe('routing-resolver:shared title', () => {
  it('keeps the tab list that each page uses as its menu', async () => {
    const tabs: Routes = [];
    tabs.push(
      {
        path: 'one',
        component: PageComponent,
        providers: [PageService],
        data: { menu: tabs },
      },
      {
        path: 'two',
        component: PageComponent,
        providers: [PageService],
        data: { menu: tabs },
      },
    );
    await MockBuilder()
      .keep(RouterModule.forChild(tabs))
      .mock(PageService, { load: () => 'mock' });

    const registered = ngMocks.get(ROUTES)[0];
    expect(registered[0].data!['menu']).toBe(registered);
    expect(registered[1].data!['menu']).toBe(registered);
    expect(registered[0].providers![0]).not.toBe(PageService);
    expect(registered[1].providers![0]).not.toBe(PageService);
    expect(tabs[0].providers![0]).toBe(PageService);
    expect(tabs[1].data!['menu']).toBe(tabs);
  });

  it('injects the registered menu when the page provides its own tabs', async () => {
    const menu = new InjectionToken<Routes>('menu');
    const tabs: Routes = [];
    tabs.push({
      path: 'tab',
      component: PageComponent,
      title: resolveTitle,
      providers: [{ provide: menu, useValue: tabs }],
    });
    await MockBuilder()
      .keep(RouterModule.forChild(tabs))
      .exclude(NG_MOCKS_RESOLVERS);

    const registered = ngMocks.get(ROUTES)[0];
    const child = createEnvironmentInjector(
      registered[0].providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(child.get(menu)).toBe(registered);
      expect(child.get(menu)[0].title).toBeUndefined();
      expect(tabs[0].title).toBe(resolveTitle);
    } finally {
      child.destroy();
    }
  });

  it('shares the child tabs with the menu supplied by their parent', async () => {
    const menu = new InjectionToken<Routes>('menu');
    const children = [
      { path: 'page', component: PageComponent, title: resolveTitle },
    ];
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          {
            path: 'tabs',
            providers: [{ provide: menu, useValue: children }],
            children,
          },
        ]),
      )
      .exclude(NG_MOCKS_RESOLVERS);

    const parent = ngMocks.get(ROUTES)[0][0];
    const child = createEnvironmentInjector(
      parent.providers!,
      TestBed.inject(EnvironmentInjector),
    );
    try {
      expect(child.get(menu)).toBe(parent.children!);
      expect(child.get(menu)[0].title).toBeUndefined();
      expect(children[0].title).toBe(resolveTitle);
    } finally {
      child.destroy();
    }
  });

  it('uses the same child in a copied menu when data comes first', async () => {
    const children = [
      {
        path: 'page',
        component: PageComponent,
        title: resolveTitle,
        providers: [PageService],
      },
    ];
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          { path: 'menu', data: { menu: [...children] }, children },
        ]),
      )
      .mock(PageService, { load: () => 'mock' })
      .exclude(NG_MOCKS_RESOLVERS);

    const parent = ngMocks.get(ROUTES)[0][0];
    const page = parent.children![0];
    expect(parent.data!['menu'][0]).toBe(page);
    expect(page.providers![0]).not.toBe(PageService);
    expect(page.title).toBeUndefined();
    expect(children[0].providers[0]).toBe(PageService);
  });

  it('uses the same child in a copied menu when children come first', async () => {
    const children = [
      {
        path: 'page',
        component: PageComponent,
        providers: [PageService],
      },
    ];
    await MockBuilder()
      .keep(
        RouterModule.forChild([
          { path: 'menu', children, data: { menu: [...children] } },
        ]),
      )
      .mock(PageService, { load: () => 'mock' });

    const parent = ngMocks.get(ROUTES)[0][0];
    const page = parent.children![0];
    expect(parent.data!['menu'][0]).toBe(page);
    expect(page.providers![0]).not.toBe(PageService);
    expect(children[0].providers[0]).toBe(PageService);
  });

  it('applies the title exclusion and local override only in the router registration', async () => {
    const pages = [
      {
        path: 'page',
        component: PageComponent,
        title: resolveTitle,
        providers: [PageService],
      },
    ];
    const menu = {
      path: 'menu',
      component: PageComponent,
      data: { pages },
    };
    await MockBuilder()
      .keep(RouterModule.forChild([menu]))
      .keep(RouterModule.forChild(pages))
      .mock(PageComponent)
      .mock(PageService, { load: () => 'mock' })
      .exclude(NG_MOCKS_RESOLVERS);

    const routes = ngMocks.get(ROUTES);
    const page = routes[0][0].data!['pages'][0];
    const route = routes[1][0];
    expect(route.title).toBeUndefined();
    expect(route.providers![0]).not.toBe(PageService);
    expect(page.title).toBe(resolveTitle);
    expect(page.providers[0]).toBe(PageService);
    expect(pages[0].title).toBe(resolveTitle);
    expect(pages[0].providers[0]).toBe(PageService);
  });
});
