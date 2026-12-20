import { MockRender, ngMocks } from 'ng-mocks';

/**
 * The browser allows cancellation when a dialog or popover opens.
 * Check opening and closing notifications separately and preserve ordinary
 * custom events with the same name on other elements.
 */
describe('ng-mocks-trigger:beforetoggle', () => {
  it('keeps a closing dialog notification local and noncancelable', () => {
    let parents = 0;
    const canceled: boolean[] = [];
    MockRender(
      '<section (beforetoggle)="parent()"><dialog open (beforetoggle)="record($event)"></dialog></section>',
      {
        parent: () => (parents += 1),
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('dialog', 'beforetoggle');
    ngMocks.trigger('dialog', 'beforetoggle', { cancelable: true });
    expect(canceled).toEqual([false, true]);
    expect(parents).toBe(0);
  });

  it('keeps opening notifications local and cancellable on a popover or dialog', () => {
    let calls = 0;
    const events: Event[] = [];
    MockRender(
      `<section (beforetoggle)="parent()">
        <button type="button" popovertarget="menu">Open</button>
        <div popover id="menu" (beforetoggle)="record($event)"></div>
        <dialog (beforetoggle)="record($event)"></dialog>
      </section>`,
      {
        parent: () => (calls += 1),
        record: (event: Event) => {
          events.push(event);
          event.preventDefault();
        },
      },
    );
    ngMocks.find<HTMLButtonElement>('button').nativeElement.click();
    expect(calls).toBe(0);
    events.length = 0;

    ngMocks.trigger('#menu', 'beforetoggle');
    ngMocks.trigger('dialog', 'beforetoggle');
    expect(calls).toBe(0);
    expect(events.length).toBe(2);
    expect(events[0].defaultPrevented).toBe(true);
    expect(events[1].defaultPrevented).toBe(true);

    ngMocks.trigger('#menu', 'beforetoggle', { bubbles: true });
    expect(calls).toBe(1);
  });

  it('bubbles a custom event of the same name on another element', () => {
    let calls = 0;
    MockRender(
      '<section (beforetoggle)="parent()"><span></span></section>',
      {
        parent: () => (calls += 1),
      },
    );
    ngMocks.trigger('span', 'beforetoggle');
    expect(calls).toBe(1);
  });
});
