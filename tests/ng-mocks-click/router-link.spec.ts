import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'click-page',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'page',
})
class PageComponent {}

describe('ngMocks.click:RouterLink', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [PageComponent],
      imports: [
        RouterTestingModule.withRoutes([
          { path: 'page', component: PageComponent },
        ]),
      ],
    });
  });

  it('navigates through an anchor with a primary click', async () => {
    const fixture = MockRender(
      '<a routerLink="/page">page</a><router-outlet></router-outlet>',
    );
    const location = ngMocks.findInstance(Location);

    ngMocks.click('a');
    await fixture.whenStable();
    expect(location.path()).toBe('/page');
  });

  it('respects an explicit middle button on a nested click target', async () => {
    const fixture = MockRender(
      '<a routerLink="/page"><span>page</span></a><router-outlet></router-outlet>',
    );
    const location = ngMocks.findInstance(Location);
    const initial = location.path();

    ngMocks.click('span', { button: 1 });
    await fixture.whenStable();
    expect(location.path()).toBe(initial);

    ngMocks.trigger('span', 'click');
    await fixture.whenStable();
    expect(location.path()).toBe('/page');
  });

  it('respects the button in a native click payload', async () => {
    const fixture = MockRender(
      '<a routerLink="/page"><span>page</span></a><router-outlet></router-outlet>',
    );
    const location = ngMocks.findInstance(Location);
    const initial = location.path();
    const payload = new MouseEvent('click', {
      bubbles: true,
      button: 1,
    });

    ngMocks.click('span', payload);
    await fixture.whenStable();
    expect(location.path()).toBe(initial);
    expect(payload.target).toBeNull();
  });

  it('respects modifier keys when creating a click from a native event', async () => {
    const fixture = MockRender(
      '<a routerLink="/page">page</a><router-outlet></router-outlet>',
    );
    const location = ngMocks.findInstance(Location);
    const initial = location.path();
    const payload = new MouseEvent('click', { ctrlKey: true });

    ngMocks.trigger('a', ngMocks.event('click', payload));
    await fixture.whenStable();
    expect(location.path()).toBe(initial);

    ngMocks.click('a', new MouseEvent('click'));
    await fixture.whenStable();
    expect(location.path()).toBe('/page');
  });
});
