import { Routes } from '@angular/router';

import collectRouteFields from './helper.route-fields';

/**
 * Inspecting a componentless group must not resolve a lazy entry in
 * its child list. Angular owns reading the route when it registers it.
 */
describe('helper.route-fields:child lists', () => {
  it('recognizes the parent without evaluating a child accessor', () => {
    let reads = 0;
    const children: Routes = [];
    Object.defineProperty(children, 0, {
      enumerable: true,
      get: () => {
        reads += 1;
        return { path: 'item', redirectTo: 'list' };
      },
    });
    const group = { path: 'shop', children };
    const { routes } = collectRouteFields([group], true);
    expect(routes.has(group)).toBe(true);
    expect(reads).toBe(0);
  });
});
