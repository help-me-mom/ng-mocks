import { MockRender, ngMocks } from 'ng-mocks';

/**
 * CSS transition and animation notifications bubble without being cancelable.
 * Check that parent listeners receive them and cannot suppress them.
 */
describe('ng-mocks-trigger:CSS notifications', () => {
  it('bubbles non-cancelable transition events', () => {
    const events: string[] = [];
    MockRender(
      `<section (transitionrun)="record($event)" (transitionstart)="record($event)"
                (transitionend)="record($event)" (transitioncancel)="record($event)">
        <span></span>
      </section>`,
      {
        record: (event: Event) => {
          event.preventDefault();
          events.push(
            event.defaultPrevented ? 'canceled' : event.type,
          );
        },
      },
    );

    ngMocks.trigger('span', 'transitionrun');
    ngMocks.trigger('span', 'transitionstart');
    ngMocks.trigger('span', 'transitionend');
    ngMocks.trigger('span', 'transitioncancel');
    expect(events).toEqual([
      'transitionrun',
      'transitionstart',
      'transitionend',
      'transitioncancel',
    ]);

    ngMocks.trigger('span', 'transitionend', { cancelable: true });
    expect(events[4]).toBe('canceled');
  });

  it('bubbles non-cancelable animation events', () => {
    const events: string[] = [];
    MockRender(
      `<section (animationstart)="record($event)" (animationiteration)="record($event)"
                (animationend)="record($event)" (animationcancel)="record($event)">
        <span></span>
      </section>`,
      {
        record: (event: Event) => {
          event.preventDefault();
          events.push(
            event.defaultPrevented ? 'canceled' : event.type,
          );
        },
      },
    );

    ngMocks.trigger('span', 'animationstart');
    ngMocks.trigger('span', 'animationiteration');
    ngMocks.trigger('span', 'animationend');
    ngMocks.trigger('span', 'animationcancel');
    expect(events).toEqual([
      'animationstart',
      'animationiteration',
      'animationend',
      'animationcancel',
    ]);

    ngMocks.trigger('span', 'animationend', { cancelable: true });
    expect(events[4]).toBe('canceled');
  });
});
