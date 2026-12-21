import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Event behavior can depend on the target element, even when a named form
 * control shadows a property. Check forms, slots, video and tracks alongside
 * custom events with the same names.
 */
describe('ng-mocks-trigger:element notifications', () => {
  it('bubbles formdata even when a named control hides the form tag', () => {
    const canceled: boolean[] = [];
    MockRender(
      '<section (formdata)="record($event)"><form ngNoForm><input name="tagName"></form></section>',
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('form', 'formdata');
    ngMocks.trigger('form', 'formdata', { cancelable: true });
    ngMocks.trigger('input', 'formdata');
    expect(canceled).toEqual([false, true, true]);
  });

  it('bubbles slotchange without permitting cancellation on the slot', () => {
    const canceled: boolean[] = [];
    MockRender(
      '<section (slotchange)="record($event)"><slot></slot><span></span></section>',
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('slot', 'slotchange');
    ngMocks.trigger('slot', 'slotchange', { cancelable: true });
    ngMocks.trigger('span', 'slotchange');
    expect(canceled).toEqual([false, true, true]);
  });

  it('keeps resize on the video and cuechange on the track', () => {
    const events: string[] = [];
    MockRender(
      `<section (resize)="parent()" (cuechange)="parent()">
        <video (resize)="record($event)"><track (cuechange)="record($event)"></video>
      </section>`,
      {
        parent: () => events.push('parent'),
        record: (event: Event) => {
          event.preventDefault();
          events.push(
            event.defaultPrevented ? 'canceled' : event.type,
          );
        },
      },
    );

    ngMocks.trigger('video', 'resize');
    ngMocks.trigger('track', 'cuechange');
    expect(events).toEqual(['resize', 'cuechange']);

    ngMocks.trigger('video', 'resize', {
      bubbles: true,
      cancelable: true,
    });
    ngMocks.trigger('track', 'cuechange', {
      bubbles: true,
      cancelable: true,
    });
    expect(events.slice(2)).toEqual([
      'canceled',
      'parent',
      'canceled',
      'parent',
    ]);
  });

  it('preserves custom resize and cuechange events on other elements', () => {
    const events: string[] = [];
    MockRender(
      '<section (resize)="record($event)" (cuechange)="record($event)"><span></span></section>',
      {
        record: (event: Event) => {
          event.preventDefault();
          if (event.defaultPrevented) {
            events.push(event.type);
          }
        },
      },
    );

    ngMocks.trigger('span', 'resize');
    ngMocks.trigger('span', 'cuechange');
    expect(events).toEqual(['resize', 'cuechange']);
  });
});
