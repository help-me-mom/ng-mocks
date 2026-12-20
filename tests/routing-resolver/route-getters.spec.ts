import { Component, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterModule, ROUTES } from '@angular/router';

import {
  MockBuilder,
  NG_MOCKS_GUARDS,
  NG_MOCKS_RESOLVERS,
  ngMocks,
} from 'ng-mocks';

@Component({ template: '', ['standalone' as never]: false })
class PageComponent {}

@Injectable()
class BlockedGuard {
  public canActivate() {
    return false;
  }
}

@Injectable()
class KeptGuard {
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

/**
 * Exclusions could miss guards, resolver entries or child routes supplied by getters.
 * Rebuild the registration after a guard change and follow shared children and inherited getters.
 * The original route stays intact and unrelated application data remains lazy.
 */
describe('routing-resolver:route getters', () => {
  it('filters a guard list on the registered route without changing the source', async () => {
    const guards = [BlockedGuard, KeptGuard];
    const page = {
      path: 'page',
      component: PageComponent,
      get canActivate() {
        return guards;
      },
    };

    await MockBuilder(PageComponent)
      .keep(RouterModule.forChild([page]))
      .exclude(NG_MOCKS_GUARDS)
      .keep(KeptGuard);

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.canActivate).toEqual([KeptGuard]);
    expect(guards).toEqual([BlockedGuard, KeptGuard]);
  });

  it('filters a resolver map returned by a route getter', async () => {
    const resolvers = { page: PageResolver };
    const page = {
      path: 'page',
      component: PageComponent,
      get resolve() {
        return resolvers;
      },
    };

    await MockBuilder(PageComponent)
      .keep(RouterModule.forChild([page]))
      .exclude(NG_MOCKS_RESOLVERS);
    expect(ngMocks.get(ROUTES)[0][0].resolve).toEqual({});
    expect(resolvers.page).toBe(PageResolver);
  });

  it('filters a resolver returned by a getter inside the map', async () => {
    const resolve = {
      get page() {
        return PageResolver;
      },
    };
    const page = { path: 'page', component: PageComponent, resolve };

    await MockBuilder(PageComponent)
      .keep(RouterModule.forChild([page]))
      .exclude(NG_MOCKS_RESOLVERS);
    expect(ngMocks.get(ROUTES)[0][0].resolve).toEqual({});
    expect(resolve.page).toBe(PageResolver);
  });

  it('uses the current guards when rebuilding the same registration', async () => {
    let active = KeptGuard;
    const page = {
      path: 'page',
      component: PageComponent,
      get canActivate() {
        return [active];
      },
    };
    const builder = MockBuilder(PageComponent)
      .keep(RouterModule.forChild([page]))
      .exclude(NG_MOCKS_GUARDS)
      .keep(KeptGuard);

    builder.build();
    active = BlockedGuard;
    await builder;
    expect(ngMocks.get(ROUTES)[0][0].canActivate).toEqual([]);
  });

  it('keeps shared children together when more than one field is a getter', async () => {
    const child = {
      path: 'page',
      get component() {
        return PageComponent;
      },
      get canActivate() {
        return [BlockedGuard];
      },
    };
    const routes = [
      { path: 'first', children: [child] },
      { path: 'second', children: [child] },
    ];

    // View Engine can copy provider values during compilation.
    TestBed.configureTestingModule({
      declarations: [PageComponent],
      imports: [RouterModule.forChild(routes)],
    });
    const native = ngMocks.get(ROUTES)[0];
    const shared = native[1].children![0] === native[0].children![0];
    TestBed.resetTestingModule();

    await MockBuilder(PageComponent)
      .keep(RouterModule.forChild(routes))
      .exclude(NG_MOCKS_GUARDS);

    const registered = ngMocks.get(ROUTES)[0];
    expect(registered[0].children![0].canActivate).toEqual([]);
    expect(
      registered[1].children![0] === registered[0].children![0],
    ).toBe(shared);
    expect(registered[1].children![0].canActivate).toEqual([]);
    expect(child.canActivate).toEqual([BlockedGuard]);
  });

  it('filters children supplied by a route class before Angular copies the route', async () => {
    let reads = 0;
    const child = {
      path: 'page',
      component: PageComponent,
      canActivate: [BlockedGuard],
    };
    class ParentRoute {
      public path = '';

      public get children() {
        return [child];
      }

      public get data() {
        reads += 1;
        return {};
      }
    }

    await MockBuilder(PageComponent)
      .keep(RouterModule.forChild([new ParentRoute()]))
      .exclude(NG_MOCKS_GUARDS);

    const parent = ngMocks.get(ROUTES)[0][0];
    expect(parent.children![0].canActivate).toEqual([]);
    expect(child.canActivate).toEqual([BlockedGuard]);
    expect(reads).toBe(0);
  });

  it('applies exclusions in nested routes without reading application data', async () => {
    let reads = 0;
    const child = {
      path: 'page',
      component: PageComponent,
      canActivate: [BlockedGuard],
    };
    const parent = {
      path: '',
      get children() {
        return [child];
      },
      data: {
        get label() {
          reads += 1;
          return 'label';
        },
      },
    };

    const builder = MockBuilder(PageComponent)
      .keep(RouterModule.forChild([parent]))
      .exclude(NG_MOCKS_GUARDS);
    builder.build();
    expect(reads).toBe(0);
    await builder;
    expect(
      ngMocks.get(ROUTES)[0][0].children![0].canActivate,
    ).toEqual([]);
    expect(child.canActivate).toEqual([BlockedGuard]);
  });
});
