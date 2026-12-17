import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:notifications', () => {
  it('keeps element scroll notifications local and non-cancelable', () => {
    const events: string[] = [];
    MockRender(
      `<div (scroll)="parent()" (scrollend)="parent()">
        <section (scroll)="record($event)" (scrollend)="record($event)"></section>
      </div>`,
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

    ngMocks.trigger('section', 'scroll');
    ngMocks.trigger('section', 'scrollend');
    expect(events).toEqual(['scroll', 'scrollend']);

    ngMocks.trigger('section', 'scrollend', {
      bubbles: true,
      cancelable: true,
    });
    expect(events).toEqual([
      'scroll',
      'scrollend',
      'canceled',
      'parent',
    ]);
  });

  it('does not cancel image load or error notifications', () => {
    const canceled: boolean[] = [];
    MockRender(
      `<img (load)="record($event)" (error)="record($event)" />
      <input type="image" (load)="record($event)" />
      <input type="text" (load)="record($event)" />`,
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('img', 'load');
    ngMocks.trigger('img', 'error');
    ngMocks.trigger('img', 'error', { cancelable: true });
    ngMocks.trigger('input[type=image]', 'load');
    ngMocks.trigger('input[type=text]', 'load');
    expect(canceled).toEqual([false, false, true, false, true]);
  });

  it('allows a dialog cancellation request but cannot undo a close or toggle', () => {
    const canceled: boolean[] = [];
    MockRender(
      `<dialog (cancel)="record($event)" (close)="record($event)" (toggle)="record($event)"></dialog>
       <details (toggle)="record($event)"></details>
       <div popover (toggle)="record($event)"></div>`,
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('dialog', 'cancel');
    ngMocks.trigger('dialog', 'close');
    ngMocks.trigger('dialog', 'toggle');
    ngMocks.trigger('details', 'toggle');
    ngMocks.trigger('[popover]', 'toggle');
    expect(canceled).toEqual([true, false, false, false, false]);
  });

  it('lets the parent observe file picker cancellation without preventing it', () => {
    const canceled: boolean[] = [];
    MockRender(
      '<div (cancel)="record($event)"><input type="file" /><input type="text" /></div>',
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('input[type=file]', 'cancel');
    ngMocks.trigger('input[type=file]', 'cancel', {
      cancelable: true,
    });
    ngMocks.trigger('input[type=text]', 'cancel');
    expect(canceled).toEqual([false, true, true]);
  });

  it('keeps validation and custom events cancelable', () => {
    const canceled: boolean[] = [];
    MockRender(
      `<input required (invalid)="record($event)" />
       <span (close)="record($event)" (toggle)="record($event)" (error)="record($event)"></span>`,
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('input', 'invalid');
    ngMocks.trigger('span', 'close');
    ngMocks.trigger('span', 'toggle');
    ngMocks.trigger('span', 'error');
    expect(canceled).toEqual([true, true, true, true]);
  });
});
