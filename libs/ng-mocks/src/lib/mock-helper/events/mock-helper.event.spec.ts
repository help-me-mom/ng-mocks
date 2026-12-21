import { MockRender, ngMocks } from 'ng-mocks';

// The spread suites also run in DOM emulators without native popover and dialog transitions.
/**
 * The same toggle event has different rules when opening and closing.
 * Compare generated dialog and popover notifications with native events.
 */
describe('ng-mocks-trigger:native beforetoggle', () => {
  it('matches a native dialog close', () => {
    const canceled: boolean[] = [];
    MockRender(
      '<dialog open (beforetoggle)="record($event)"></dialog>',
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );
    const dialog =
      ngMocks.find<HTMLDialogElement>('dialog').nativeElement;
    dialog.close();
    expect(canceled).toEqual([false]);
    dialog.open = true;
    ngMocks.trigger(dialog, 'beforetoggle');
    expect(canceled).toEqual([false, false]);
  });

  it('matches a native popover close after a button opens it', () => {
    const canceled: boolean[] = [];
    MockRender(
      '<button type="button" popovertarget="menu">Open</button><div id="menu" popover (beforetoggle)="record($event)"></div>',
      {
        record: (event: ToggleEvent) => {
          if (event.newState !== 'open') {
            event.preventDefault();
            canceled.push(event.defaultPrevented);
          }
        },
      },
    );
    const menu = ngMocks.find<HTMLElement>('#menu').nativeElement;
    ngMocks.click('button');
    menu.hidePopover();
    expect(canceled).toEqual([false]);
    ngMocks.click('button');
    ngMocks.trigger(menu, 'beforetoggle');
    ngMocks.trigger(menu, 'beforetoggle', { cancelable: true });
    expect(canceled).toEqual([false, false, true]);
  });
});
