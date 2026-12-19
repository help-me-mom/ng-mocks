import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:shadow-input', () => {
  it('delivers native input events to the host and keeps change events local', () => {
    const events: Event[] = [];
    MockRender(
      '<div (input)="record($event)" (change)="record($event)"></div>',
      {
        record: (event: Event) => events.push(event),
      },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const root = host.attachShadow({ mode: 'open' });
    const input = document.createElement('input');
    root.append(input);

    ngMocks.trigger(input, 'input');
    expect(events.length).toBe(1);
    expect(events[0].target).toBe(host);
    expect(events[0].type).toBe('input');

    ngMocks.trigger(input, 'change');
    ngMocks.trigger(input, 'input', { composed: false });
    expect(events.length).toBe(1);
  });

  it('keeps custom input events local unless requested', () => {
    const host = document.createElement('div');
    const root = host.attachShadow({ mode: 'open' });
    const child = document.createElement('div');
    root.append(child);
    let calls = 0;
    host.addEventListener('input', () => {
      calls += 1;
    });

    ngMocks.trigger(child, 'input');
    expect(calls).toBe(0);
    ngMocks.trigger(child, 'input', { composed: true });
    expect(calls).toBe(1);
  });
});
