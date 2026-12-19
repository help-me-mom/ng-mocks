import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:shadow focus', () => {
  it('retargets focus and blur without bubbling or allowing cancellation', () => {
    const events: Event[] = [];
    MockRender(
      '<div (focus)="record($event)" (blur)="record($event)"></div>',
      { record: (event: Event) => events.push(event) },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(input);

    ngMocks.trigger(input, 'focus');
    ngMocks.trigger(input, 'blur');
    expect(events.length).toBe(2);
    expect(events[0].target).toBe(host);
    expect(events[0].type).toBe('focus');
    expect(events[0].bubbles).toBe(false);
    expect(events[1].type).toBe('blur');
    expect(events[1].cancelable).toBe(false);
  });

  it('retargets focus notifications to the shadow host', () => {
    const events: Event[] = [];
    MockRender(
      '<div (focusin)="record($event)" (focusout)="record($event)"></div>',
      { record: (event: Event) => events.push(event) },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(input);

    ngMocks.trigger(input, 'focusin');
    ngMocks.trigger(input, 'focusout');
    expect(events.length).toBe(2);
    expect(events[0].target).toBe(host);
    expect(events[0].type).toBe('focusin');
    expect(events[1].type).toBe('focusout');

    ngMocks.trigger(input, 'focusin', { composed: false });
    expect(events.length).toBe(2);
  });

  it('delivers mouse and pointer presses without forwarding local enter events', () => {
    const events: Event[] = [];
    MockRender(
      `<div (mousedown)="record($event)" (pointerdown)="record($event)"
        (mouseenter)="record($event)" (pointerenter)="record($event)"></div>`,
      { record: (event: Event) => events.push(event) },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(input);

    ngMocks.trigger(input, 'mousedown');
    ngMocks.trigger(input, 'pointerdown');
    ngMocks.trigger(input, 'mouseenter');
    ngMocks.trigger(input, 'pointerenter');
    expect(events.length).toBe(2);
    expect(events[0].target).toBe(host);
    expect(events[0].type).toBe('mousedown');
    expect(events[1].type).toBe('pointerdown');

    ngMocks.trigger(input, 'mousedown', { composed: false });
    expect(events.length).toBe(2);
  });
});
