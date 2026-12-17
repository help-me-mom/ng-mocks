import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:shadow-click', () => {
  it('delivers a click to the shadow host with the same target as a native click', () => {
    const targets: Array<EventTarget | null> = [];
    MockRender('<div (click)="record($event)"></div>', {
      record: (event: Event) => targets.push(event.target),
    });
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<button>Save</button>';
    const button = root.querySelector('button')!;

    // Outside the shadow root the browser reports the host as the target.
    button.click();
    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(host);

    ngMocks.click(button);
    expect(targets.length).toBe(2);
    expect(targets[1]).toBe(host);
  });

  it('lets the host cancel checkbox activation unless the click stays inside the shadow root', () => {
    let clicks = 0;
    MockRender('<div (click)="cancel($event)"></div>', {
      cancel: (event: Event) => {
        clicks += 1;
        event.preventDefault();
      },
    });
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<input type="checkbox" />';
    const input = root.querySelector('input')!;

    ngMocks.click(input);
    expect(clicks).toBe(1);
    expect(input.checked).toBe(false);

    ngMocks.click(input, { composed: false });
    expect(clicks).toBe(1);
    expect(input.checked).toBe(true);
  });
});
