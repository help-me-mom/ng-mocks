import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Touch and drag events must reach listeners outside a shadow root.
 * Check propagation and cancellation for gestures, touchcancel and drops.
 */
describe('ng-mocks-trigger:shadow gestures', () => {
  it('delivers touch events and prevents cancellation of touchcancel', () => {
    const events: Event[] = [];
    MockRender(
      '<div (touchstart)="record($event)" (touchmove)="record($event)" (touchend)="record($event)" (touchcancel)="record($event)"></div>',
      { record: (event: Event) => events.push(event) },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const item = document.createElement('span');
    host.attachShadow({ mode: 'open' }).append(item);
    ngMocks.trigger(item, 'touchstart');
    ngMocks.trigger(item, 'touchmove');
    ngMocks.trigger(item, 'touchend');
    ngMocks.trigger(item, 'touchcancel');
    ngMocks.trigger(item, 'touchstart', { composed: false });
    expect(events.length).toBe(4);
    expect(events[0].target).toBe(host);
    expect(events[3].cancelable).toBe(false);
  });

  it('delivers drag and drop events and preserves cancellation rules', () => {
    const events: Event[] = [];
    MockRender(
      '<div (dragstart)="record($event)" (drag)="record($event)" (dragenter)="record($event)" (dragover)="record($event)" (dragleave)="record($event)" (drop)="record($event)" (dragend)="record($event)"></div>',
      { record: (event: Event) => events.push(event) },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const item = document.createElement('span');
    host.attachShadow({ mode: 'open' }).append(item);
    ngMocks.trigger(item, 'dragstart');
    ngMocks.trigger(item, 'drag');
    ngMocks.trigger(item, 'dragenter');
    ngMocks.trigger(item, 'dragover');
    ngMocks.trigger(item, 'dragleave');
    ngMocks.trigger(item, 'drop');
    ngMocks.trigger(item, 'dragend');
    expect(events.length).toBe(7);
    expect(events[3].cancelable).toBe(true);
    expect(events[4].cancelable).toBe(false);
    expect(events[5].cancelable).toBe(true);
    expect(events[6].cancelable).toBe(false);
  });
});
