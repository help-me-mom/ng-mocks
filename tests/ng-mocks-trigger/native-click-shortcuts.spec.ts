import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Native mouse events include false defaults for all modifier keys.
 * They must preserve the shortcut in the event name so RouterLink can recognize a modified click.
 */
describe('ngMocks.trigger:native click shortcuts', () => {
  it('combines the shortcut with modifiers and a button from the native event', () => {
    const payload = new MouseEvent('click', {
      button: 1,
      shiftKey: true,
    });
    const event = ngMocks.event(
      'click.control',
      payload,
    ) as MouseEvent;
    expect(event.ctrlKey).toBe(true);
    expect(event.shiftKey).toBe(true);
    expect(event.button).toBe(1);
    expect(payload.ctrlKey).toBe(false);
  });

  it('keeps RouterLink on the current page for a modified click', async () => {
    TestBed.configureTestingModule({
      imports: [
        RouterTestingModule.withRoutes([
          { path: 'page', children: [] },
        ]),
      ],
    });
    const fixture = MockRender('<a routerLink="/page">page</a>');
    const location = ngMocks.findInstance(Location);
    const initial = location.path();
    ngMocks.trigger(
      'a',
      'click.control',
      new MouseEvent('click', { bubbles: true }),
    );
    await fixture.whenStable();
    expect(location.path()).toBe(initial);
  });
});
