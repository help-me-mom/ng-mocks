import { Component, NgModule } from '@angular/core';
import { ResolveFn, ROUTES, Routes } from '@angular/router';

import { MockBuilder, NG_MOCKS_RESOLVERS, ngMocks } from 'ng-mocks';

@Component({ standalone: true, template: '' })
class PageComponent {}

const resolveTitle: ResolveFn<string> = () => 'page';

/**
 * A getter for the multi flag on a ROUTES provider could be read twice or missed on a class.
 * Check the read count and exclude title resolvers for both provider forms.
 * The application data and source routes must remain intact.
 */
describe('routing-resolver:route providers', () => {
  it('uses the registered multi flag when excluding title resolvers', async () => {
    let reads = 0;
    const routes: Routes = [
      { path: 'page', component: PageComponent, title: resolveTitle },
    ];
    @NgModule({
      providers: [
        {
          provide: ROUTES,
          useValue: routes,
          get multi() {
            reads += 1;
            return true;
          },
        },
      ],
    })
    class PageModule {}
    await MockBuilder().keep(PageModule).exclude(NG_MOCKS_RESOLVERS);

    const registered = ngMocks.get(ROUTES)[0];
    expect(registered[0].title).toBeUndefined();
    expect(registered[0].component).toBe(PageComponent);
    expect(routes[0].title).toBe(resolveTitle);
    expect(reads).toBe(1);
  });

  it('preserves application data on routes supplied by a provider class', async () => {
    const data = { resolve: { status: 'active' } };
    const routes: Routes = [
      {
        path: 'page',
        component: PageComponent,
        title: resolveTitle,
        data,
      },
    ];
    class PageRoutes {
      public readonly provide = ROUTES;
      public readonly useValue = routes;

      public get multi() {
        return true;
      }
    }
    @NgModule({ providers: [new PageRoutes()] })
    class FeatureModule {}
    await MockBuilder()
      .keep(FeatureModule)
      .exclude(NG_MOCKS_RESOLVERS);

    const page = ngMocks.get(ROUTES)[0][0];
    expect(page.title).toBeUndefined();
    expect(page.data).toEqual({ resolve: { status: 'active' } });
    expect(routes[0].title).toBe(resolveTitle);
  });
});
