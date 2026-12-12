import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterModule, ROUTES } from '@angular/router';

import {
  getMockedNgDefOf,
  isMockOf,
  MockBuilder,
  ngMocks,
} from 'ng-mocks';

let constructions = 0;

@Component({ standalone: true, template: '' })
class PageComponent {
  public constructor() {
    constructions++;
  }
}

@Component({ standalone: true, template: '' })
class ReplacementComponent {}

const routes = [{ path: 'page', component: PageComponent }];

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:routes', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('uses the mock even when the route is the only reference to the page', async () => {
    await MockBuilder()
      .keep(RouterModule.forChild(routes))
      .mock(PageComponent);

    const page = ngMocks.get(ROUTES)[0][0].component!;
    const fixture = TestBed.createComponent(page);
    expect(isMockOf(fixture.componentInstance, PageComponent)).toBe(
      true,
    );
    expect(constructions).toBe(0);
    expect(routes[0].component).toBe(PageComponent);
  });

  it('reads the current route when remapping on a fresh build', async () => {
    const pages = [{ path: 'first', component: PageComponent }];
    const builder = MockBuilder()
      .keep(RouterModule.forChild(pages))
      .mock(PageComponent);
    pages[0].path = 'second';
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].path).toBe('second');
    expect(ngMocks.get(ROUTES)[0][0].component).not.toBe(
      PageComponent,
    );
  });

  it('reads the current route after a previous remapping', async () => {
    const pages = [{ path: 'first', component: PageComponent }];
    const builder = MockBuilder()
      .keep(RouterModule.forChild(pages))
      .mock(PageComponent);
    builder.build();
    pages[0].path = 'second';
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].path).toBe('second');
    expect(ngMocks.get(ROUTES)[0][0].component).not.toBe(
      PageComponent,
    );
  });

  it('reuses an unchanged remapped route', () => {
    const builder = MockBuilder()
      .keep(RouterModule.forChild(routes))
      .mock(PageComponent);
    const first = builder.build();
    const second = builder.build();

    expect(second.imports![0]).toBe(first.imports![0]);
    TestBed.configureTestingModule(second);
    expect(ngMocks.get(ROUTES)[0][0].component).toBe(
      getMockedNgDefOf(PageComponent, 'c'),
    );
  });

  it('preserves route strings that equal an excluded token', async () => {
    const pages = [
      {
        path: 'page',
        component: PageComponent,
        data: { tags: ['page'] },
      },
    ];
    await MockBuilder()
      .keep(RouterModule.forChild(pages))
      .mock(PageComponent)
      .exclude('page');

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.path).toBe('page');
    expect(route.data?.['tags']).toEqual(['page']);
    expect(route.component).not.toBe(PageComponent);
    expect(pages[0].path).toBe('page');
    expect(pages[0].data.tags).toEqual(['page']);
  });

  it('excludes string tokens in guard and resolver positions', async () => {
    const pages = [
      {
        path: 'page',
        canActivate: ['page'],
        resolve: { value: 'page' },
      },
    ];
    await MockBuilder()
      .keep(RouterModule.forChild(pages))
      .exclude('page');

    const route = ngMocks.get(ROUTES)[0][0];
    expect(route.path).toBe('page');
    expect(route.canActivate).toEqual([]);
    expect(route.resolve).toEqual({});
    expect(pages[0].canActivate).toEqual(['page']);
    expect(pages[0].resolve).toEqual({ value: 'page' });
  });

  it('updates guards after filtering an earlier route', async () => {
    const guards = ['removed'];
    const builder = MockBuilder()
      .keep(
        RouterModule.forChild([
          { path: 'page', canActivate: guards },
        ]),
      )
      .exclude('removed');
    builder.build();
    guards[0] = 'current';
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].canActivate).toEqual([
      'current',
    ]);
  });

  it('updates resolvers after filtering an earlier route', async () => {
    const resolve = { value: 'removed' };
    const builder = MockBuilder()
      .keep(RouterModule.forChild([{ path: 'page', resolve }]))
      .exclude('removed');
    builder.build();
    resolve.value = 'current';
    await builder;

    expect(ngMocks.get(ROUTES)[0][0].resolve).toEqual(resolve);
  });

  it('retains the selected replacement in the route', async () => {
    await MockBuilder()
      .keep(RouterModule.forChild(routes))
      .replace(PageComponent, ReplacementComponent);

    expect(ngMocks.get(ROUTES)[0][0].component).toBe(
      ReplacementComponent,
    );
    expect(routes[0].component).toBe(PageComponent);
  });
});
