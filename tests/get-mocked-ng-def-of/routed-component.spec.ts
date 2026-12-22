import { Component, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import {
  getMockedNgDefOf,
  MockComponent,
  MockPipe,
  ngMocks,
} from 'ng-mocks';

@Pipe({ name: 'routeLabel', standalone: true })
class RouteLabel implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

@Component({
  selector: 'route-page',
  standalone: true,
  imports: [RouteLabel],
  template: '{{ "page" | routeLabel }}',
})
class Page {}

@Component({
  selector: 'route-other',
  standalone: true,
  template: 'Other',
})
class Other {}

/**
 * The router creates a standalone component outside the host's imports.
 * Lookup must follow the active page and its private pipe until navigation removes the page.
 */
describe('getMockedNgDefOf:routed component', () => {
  afterEach(() => ngMocks.reset());

  it('rejects an earlier mock while the real page is active', async () => {
    const earlier = MockComponent(Page);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'page', component: Page },
          { path: 'other', component: Other },
        ]),
      ],
      teardown: { destroyAfterEach: true },
    });

    const harness = await RouterTestingHarness.create('/page');
    expect(harness.routeNativeElement?.textContent).toBe('page');
    expect(() => getMockedNgDefOf(earlier, 'c')).toThrow(
      new Error(`There is no mock for ${Page.name}`),
    );

    await harness.navigateByUrl('/other');
    expect(harness.routeNativeElement?.textContent).toBe('Other');
    expect(getMockedNgDefOf(earlier, 'c')).toBe(earlier);
  });

  it('selects the private pipe of a routed page', async () => {
    const earlier = MockPipe(RouteLabel, () => 'earlier');
    const active = MockPipe(RouteLabel, () => 'active');
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'page', component: Page }])],
      teardown: { destroyAfterEach: true },
    });
    TestBed.overrideComponent(Page, { set: { imports: [active] } });

    const harness = await RouterTestingHarness.create('/page');
    expect(harness.routeNativeElement?.textContent).toBe('active');
    expect(getMockedNgDefOf(earlier, 'p')).toBe(active);
  });
});
