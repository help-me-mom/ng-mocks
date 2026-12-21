import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Text selection events differ in whether they bubble or allow cancellation.
 * Check each phase and preserve explicit event objects and custom events.
 */
describe('ng-mocks-trigger:selection', () => {
  it('bubbles text selection without allowing the parent to cancel it', () => {
    const canceled: boolean[] = [];
    MockRender(
      '<section (select)="record($event)"><input value="text"><textarea>text</textarea></section>',
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('input', 'select');
    ngMocks.trigger('textarea', 'select');
    expect(canceled).toEqual([false, false]);

    ngMocks.trigger('input', 'select', { cancelable: true });
    expect(canceled).toEqual([false, false, true]);
  });

  it('lets a parent cancel selection start but not a selection change', () => {
    const canceled: boolean[] = [];
    MockRender(
      '<section (selectstart)="record($event)" (selectionchange)="record($event)"><input><textarea></textarea></section>',
      {
        record: (event: Event) => {
          event.preventDefault();
          canceled.push(event.defaultPrevented);
        },
      },
    );

    ngMocks.trigger('input', 'selectstart');
    ngMocks.trigger('input', 'selectionchange');
    ngMocks.trigger('textarea', 'selectionchange');
    expect(canceled).toEqual([true, false, false]);
  });

  it('preserves custom select events and explicit event objects', () => {
    const events: Event[] = [];
    MockRender(
      '<section (select)="record($event)"><span></span><input type="checkbox"><textarea></textarea></section>',
      {
        record: (event: Event) => events.push(event),
      },
    );

    ngMocks.trigger('span', 'select');
    ngMocks.trigger('input', 'select');
    const custom = ngMocks.event('select');
    ngMocks.trigger('textarea', custom);
    expect(events.length).toBe(3);
    expect(events[0].cancelable).toBe(true);
    expect(events[1].cancelable).toBe(true);
    expect(events[2]).toBe(custom);
    expect(custom.cancelable).toBe(true);
  });
});
