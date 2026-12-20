import { Component } from '@angular/core';
import { ResolveFn, RouterModule, ROUTES } from '@angular/router';

import { MockBuilder, NG_MOCKS_RESOLVERS, ngMocks } from 'ng-mocks';

@Component({ standalone: true, template: '' })
class PageComponent {}

/**
 * A route title getter may return a resolver function or plain text.
 * The test excludes the function from the registered route, keeps the text and checks that
 * the original getter still returns the resolver.
 */
describe('routing-resolver:title getter', () => {
  it('filters the selected title resolver and keeps plain titles', async () => {
    const resolveTitle: ResolveFn<string> = () => 'page';
    const page = {
      path: 'page',
      component: PageComponent,
      get title() {
        return resolveTitle;
      },
    };
    const other = {
      path: 'other',
      component: PageComponent,
      get title() {
        return 'other';
      },
    };

    await MockBuilder()
      .keep(RouterModule.forChild([page, other]))
      .exclude(NG_MOCKS_RESOLVERS);
    const routes = ngMocks.get(ROUTES)[0];
    expect(routes[0].title).toBeUndefined();
    expect(routes[1].title).toBe('other');
    expect(page.title).toBe(resolveTitle);
  });
});
