import { Component } from '@angular/core';
import { RouterModule, ROUTES, Routes } from '@angular/router';

import { getMockedNgDefOf, MockBuilder, ngMocks } from 'ng-mocks';

@Component({ standalone: true, template: '' })
class PageComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:changes to retained routes', () => {
  it('filters a changed guard in a fresh build', async () => {
    const guards = ['current'];
    const builder = MockBuilder()
      .keep(
        RouterModule.forChild([
          { path: 'page', canActivate: guards },
        ]),
      )
      .exclude('removed');
    guards[0] = 'removed';
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].canActivate).toEqual([]);
    expect(guards).toEqual(['removed']);
  });

  it('filters a newly excluded guard after a retained guard', async () => {
    const guards = ['current'];
    const builder = MockBuilder()
      .keep(
        RouterModule.forChild([
          { path: 'page', canActivate: guards },
        ]),
      )
      .exclude('removed');
    builder.build();
    guards[0] = 'removed';
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].canActivate).toEqual([]);
    expect(guards).toEqual(['removed']);
  });

  it('filters a newly excluded resolver after a retained resolver', async () => {
    const resolve = { item: 'current' };
    const builder = MockBuilder()
      .keep(RouterModule.forChild([{ path: 'page', resolve }]))
      .exclude('removed');
    builder.build();
    resolve.item = 'removed';
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].resolve).toEqual({});
    expect(resolve.item).toBe('removed');
  });

  it('remaps a new page in a fresh build', async () => {
    const routes: Routes = [];
    const builder = MockBuilder()
      .keep(RouterModule.forChild(routes))
      .mock(PageComponent);
    routes.push({ path: 'page', component: PageComponent });
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].component).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
    expect(routes[0].component).toBe(PageComponent);
  });

  it('remaps a new page after an empty route list', async () => {
    const routes: Routes = [];
    const builder = MockBuilder()
      .keep(RouterModule.forChild(routes))
      .mock(PageComponent);
    builder.build();
    routes.push({ path: 'page', component: PageComponent });
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].component).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
    expect(routes[0].component).toBe(PageComponent);
  });

  it('reuses the module while the retained route is unchanged', () => {
    const routes = [{ path: 'page', canActivate: ['current'] }];
    const builder = MockBuilder()
      .keep(RouterModule.forChild(routes))
      .exclude('removed');
    const first = builder.build();
    const second = builder.build();

    expect(second.imports![0]).toBe(first.imports![0]);
  });

  it('reuses an unchanged route with a NaN value', () => {
    const routes = [{ path: 'page', data: { value: NaN } }];
    const builder = MockBuilder().keep(RouterModule.forChild(routes));
    const first = builder.build();
    const second = builder.build();

    expect(second.imports![0]).toBe(first.imports![0]);
  });
});
