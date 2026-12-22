import { InjectionToken, NgModule } from '@angular/core';

import { MockBuilder, NG_MOCKS_RESOLVERS, ngMocks } from 'ng-mocks';

const items = [
  { path: '/settings', title: () => 'Settings' },
  { path: 'profile', title: () => 'Profile' },
];
const LINKS = new InjectionToken<Array<typeof items>>('ROUTES');

@NgModule({
  providers: [{ provide: LINKS, useValue: items, multi: true }],
})
class MenuLinksModule {}

/**
 * A menu token can have the same description as Angular's ROUTES.
 * Excluding title resolvers must leave callbacks on absolute and relative links intact.
 */
describe('routing-resolver:menu links', () => {
  it('preserves the parent and child callbacks in a nested menu', async () => {
    const profile = { path: 'profile', title: () => 'Profile' };
    const settings = {
      path: 'settings',
      title: () => 'Settings',
      children: [profile],
    };
    const menu = new InjectionToken<Array<Array<typeof settings>>>(
      'ROUTES',
    );
    @NgModule({
      providers: [
        { provide: menu, useValue: [settings], multi: true },
      ],
    })
    class SettingsModule {}

    await MockBuilder()
      .keep(SettingsModule)
      .exclude(NG_MOCKS_RESOLVERS);
    const parent = ngMocks.get(menu)[0][0];
    expect(parent.title).toBe(settings.title);
    expect(parent.children[0].title).toBe(profile.title);
  });

  it('preserves application links under a token named ROUTES', async () => {
    await MockBuilder()
      .keep(MenuLinksModule)
      .exclude(NG_MOCKS_RESOLVERS);
    expect(ngMocks.get(LINKS)[0][0].title).toBe(items[0].title);
    expect(ngMocks.get(LINKS)[0][1].title).toBe(items[1].title);
  });
});
