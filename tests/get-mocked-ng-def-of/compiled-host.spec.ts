import { TestBed } from '@angular/core/testing';
import { provideRouter, RouterOutlet } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import {
  getMockedNgDefOf,
  isMockOf,
  MockDirective,
  ngMocks,
} from 'ng-mocks';

/**
 * The router harness creates a compiled standalone host with a private RouterOutlet import.
 * Its real outlet must take precedence over a mock created before this TestBed.
 */
describe('getMockedNgDefOf:compiled host', () => {
  afterEach(() => ngMocks.reset());

  it('uses the real outlet from the harness', async () => {
    const earlier = MockDirective(RouterOutlet);
    TestBed.configureTestingModule({
      providers: [provideRouter([])],
      teardown: { destroyAfterEach: true },
    });

    const harness = await RouterTestingHarness.create();
    harness.detectChanges();
    const outlet = ngMocks.findInstance(RouterOutlet);
    expect(isMockOf(outlet, RouterOutlet)).toBe(false);
    expect(() => getMockedNgDefOf(earlier, 'd')).toThrow(
      new Error(`There is no mock for ${RouterOutlet.name}`),
    );
  });
});
