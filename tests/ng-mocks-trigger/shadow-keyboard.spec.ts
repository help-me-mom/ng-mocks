import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:shadow-keyboard', () => {
  it('delivers keyboard events to the host unless composed is disabled', () => {
    const events: Event[] = [];
    MockRender(
      '<div (keydown.enter)="record($event)" (keypress)="record($event)" (keyup.enter)="record($event)"></div>',
      { record: (event: Event) => events.push(event) },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const root = host.attachShadow({ mode: 'open' });
    const input = document.createElement('input');
    root.append(input);

    ngMocks.trigger(input, 'keydown.enter');
    ngMocks.trigger(input, 'keypress');
    ngMocks.trigger(input, 'keyup.enter');
    expect(events.length).toBe(3);
    expect(events[0].target).toBe(host);
    expect(events[0].type).toBe('keydown');
    expect(events[1].type).toBe('keypress');
    expect(events[2].type).toBe('keyup');

    ngMocks.trigger(input, 'keydown.enter', { composed: false });
    expect(events.length).toBe(3);
  });
});
