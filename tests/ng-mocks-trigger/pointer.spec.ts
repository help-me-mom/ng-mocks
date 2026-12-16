import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:pointer', () => {
  it('keeps mouse and pointer boundary events non-cancelable', () => {
    const canceled: boolean[] = [];
    MockRender(
      `<button (mouseenter)="record($event)" (mouseleave)="record($event)"
        (pointerenter)="record($event)" (pointerleave)="record($event)"></button>`,
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('button', 'mouseenter');
    ngMocks.trigger('button', 'mouseleave');
    ngMocks.trigger('button', 'pointerenter');
    ngMocks.trigger('button', 'pointerleave');

    expect(canceled).toEqual([false, false, false, false]);
  });

  it('bubbles pointer notifications without letting a parent cancel them', () => {
    const events: Event[] = [];
    MockRender(
      `<div (pointercancel)="record($event)" (pointerrawupdate)="record($event)"
        (gotpointercapture)="record($event)" (lostpointercapture)="record($event)">
        <button></button>
      </div>`,
      { record: (event: Event) => events.push(event) },
    );

    ngMocks.trigger('button', 'pointercancel');
    ngMocks.trigger('button', 'pointerrawupdate');
    ngMocks.trigger('button', 'gotpointercapture');
    ngMocks.trigger('button', 'lostpointercapture');

    expect(events.length).toBe(4);
    for (const event of events) {
      event.preventDefault();
      expect(event.defaultPrevented).toBe(false);
    }
  });

  it('preserves explicit cancellation and cancelable pointer actions', () => {
    const enter = ngMocks.event('pointerenter', { cancelable: true });
    const down = ngMocks.event('pointerdown');
    const cancel = ngMocks.event('pointercancel');

    enter.preventDefault();
    down.preventDefault();
    cancel.preventDefault();

    expect(enter.defaultPrevented).toBe(true);
    expect(down.defaultPrevented).toBe(true);
    expect(cancel.defaultPrevented).toBe(false);
  });
});
