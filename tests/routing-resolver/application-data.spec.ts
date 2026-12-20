import { InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Routes } from '@angular/router';

import {
  MockBuilder,
  NG_MOCKS_GUARDS,
  NG_MOCKS_RESOLVERS,
  ngMocks,
} from 'ng-mocks';

const LABELS = new InjectionToken<{ resolve: { status: string } }>(
  'labels',
);
const PERMISSIONS = new InjectionToken<{ canActivate: string[] }>(
  'permissions',
);
const PAGES = new InjectionToken<Routes>('pages');
const matchPage = () => null;
const pageGuard = () => true;

@NgModule({
  providers: [
    { provide: LABELS, useValue: { resolve: { status: 'active' } } },
    {
      provide: PERMISSIONS,
      useValue: { canActivate: ['administrator'] },
    },
    {
      provide: PAGES,
      useValue: [
        {
          matcher: matchPage,
          canActivate: [pageGuard],
          children: [],
        },
      ],
    },
  ],
})
class SettingsModule {}

/**
 * Token descriptions and fields such as resolve or canActivate can also occur in application data.
 * The tests exclude guards and resolvers from routes with an unnamed token or a custom matcher.
 * They preserve path strings, labels, permissions and lazy menu getters on unrelated tokens.
 */
describe('routing-resolver:application data', () => {
  it('filters a route list when Angular omits the token description', async () => {
    // The production router declares ROUTES with an empty description.
    const routes = new InjectionToken<Routes[]>('');
    const pages = [
      { path: 'settings', children: [], canActivate: [pageGuard] },
    ];

    @NgModule({
      providers: [{ provide: routes, useValue: pages, multi: true }],
    })
    class PagesModule {}

    await MockBuilder().keep(PagesModule).exclude(NG_MOCKS_GUARDS);
    expect(ngMocks.get(routes)[0][0].canActivate).toEqual([]);
    expect(pages[0].canActivate).toEqual([pageGuard]);
  });

  it('keeps path strings on a separate token with the router description', async () => {
    const paths = new InjectionToken<string[][]>('ROUTES');
    const names = ['/settings'];
    @NgModule({
      providers: [{ provide: paths, useValue: names, multi: true }],
    })
    class PathListModule {}

    await MockBuilder().keep(PathListModule);
    expect(ngMocks.get(paths)).toEqual([['/settings']]);
    expect(names).toEqual(['/settings']);
  });

  it('keeps menu getters lazy on an unnamed multi token', async () => {
    let reads = 0;
    const menu = new InjectionToken<Array<Array<{ title: string }>>>(
      '',
    );
    const items = [
      {
        get title() {
          reads += 1;
          return 'Home';
        },
      },
      {
        path: 'settings',
        get title() {
          reads += 1;
          return 'Settings';
        },
      },
    ];

    @NgModule({
      providers: [{ provide: menu, useValue: items, multi: true }],
    })
    class MenuModule {}

    // View Engine reads literal provider values when it compiles a module.
    TestBed.configureTestingModule({ imports: [MenuModule] });
    const native = ngMocks.get(menu);
    const original = native[0] === items;
    const compilationReads = reads;
    expect(native[0][1].title).toBe('Settings');
    const totalReads = reads;
    TestBed.resetTestingModule();
    reads = 0;

    const builder = MockBuilder().keep(MenuModule);
    builder.build();
    expect(reads).toBe(0);
    await builder;
    const registered = ngMocks.get(menu);
    expect(registered[0] === items).toBe(original);
    expect(reads).toBe(compilationReads);
    expect(registered[0][1].title).toBe('Settings');
    expect(reads).toBe(totalReads);
  });

  it('keeps labels when excluding route resolvers', async () => {
    await MockBuilder()
      .keep(SettingsModule)
      .exclude(NG_MOCKS_RESOLVERS);
    expect(ngMocks.get(LABELS).resolve.status).toBe('active');
  });

  it('still filters routes that use a matcher instead of a path', async () => {
    await MockBuilder().keep(SettingsModule).exclude(NG_MOCKS_GUARDS);
    const page = ngMocks.get(PAGES)[0];
    expect(page.matcher).toBe(matchPage);
    expect(page.canActivate).toEqual([]);
  });

  it('keeps permissions when excluding route guards', async () => {
    await MockBuilder().keep(SettingsModule).exclude(NG_MOCKS_GUARDS);
    expect(ngMocks.get(PERMISSIONS).canActivate).toEqual([
      'administrator',
    ]);
  });
});
