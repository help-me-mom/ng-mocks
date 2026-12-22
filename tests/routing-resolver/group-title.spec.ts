import { Component } from '@angular/core';
import { RouterModule, ROUTES, Routes } from '@angular/router';

import { MockBuilder, NG_MOCKS_RESOLVERS, ngMocks } from 'ng-mocks';

@Component({
  selector: 'route-profile-page',
  standalone: true,
  template: '',
})
class ProfilePage {}

/**
 * A componentless route can supply its own title resolver.
 * Filtering grouped menus must still remove dynamic titles from real routes and their children.
 */
describe('routing-resolver:componentless groups', () => {
  it('excludes the title resolvers on the group and on the page', async () => {
    const title = () => 'Settings';
    const routes: Routes = [
      {
        path: 'settings',
        title,
        children: [
          { path: 'profile', title, component: ProfilePage },
        ],
      },
    ];

    await MockBuilder()
      .keep(RouterModule.forChild(routes))
      .exclude(NG_MOCKS_RESOLVERS);
    const group = ngMocks.get(ROUTES)[0][0];
    expect(group.title).toBeUndefined();
    expect(group.children![0].title).toBeUndefined();
    expect(routes[0].title).toBe(title);
    expect(routes[0].children![0].title).toBe(title);
  });
});
