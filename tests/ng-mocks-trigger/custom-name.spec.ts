import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-trigger:custom name', () => {
  it('keeps the single letter shortcut when no custom detail was supplied', () => {
    const keys: string[] = [];
    MockRender('<button (shortcut)="record($event.key)"></button>', {
      record: (key: string) => keys.push(key),
    });

    ngMocks.trigger('button', 'shortcut.a');
    expect(keys).toEqual(['a']);
  });

  it('dispatches a letter shortcut on a custom Angular event', () => {
    const events: KeyboardEvent[] = [];
    MockRender('<button (shortcut)="record($event)"></button>', {
      record: (event: KeyboardEvent) => events.push(event),
    });

    ngMocks.trigger('button', 'shortcut.control.s');
    expect(events.length).toBe(1);
    expect(events[0].ctrlKey).toBe(true);
    expect(events[0].key).toBe('s');
  });

  it('retains a digit after a modifier on a custom event', () => {
    const event = ngMocks.event('shortcut.meta.5') as KeyboardEvent;
    expect(event.type).toBe('shortcut');
    expect(event.metaKey).toBe(true);
    expect(event.key).toBe('5');
  });

  it('keeps a named key after a modifier on a custom event', () => {
    const event = ngMocks.event(
      'customEvent.control.enter',
    ) as KeyboardEvent;
    expect(event.type).toBe('customEvent');
    expect(event.ctrlKey).toBe(true);
    expect(event.key).toBe('Enter');
  });

  it('dispatches a click with both keyboard modifiers', () => {
    const element = document.createElement('button');
    const events: boolean[] = [];
    element.addEventListener('click', event =>
      events.push(event.ctrlKey, event.shiftKey),
    );

    ngMocks.trigger(element, 'click.control.shift');
    expect(events).toEqual([true, true]);
  });

  it('dispatches the full name of a custom modal event', () => {
    const element = document.createElement('div');
    const events: string[] = [];
    element.addEventListener('shown.bs.modal', event =>
      events.push(event.type),
    );
    element.addEventListener('shown', event =>
      events.push(event.type),
    );

    ngMocks.trigger(element, 'shown.bs.modal');
    expect(events).toEqual(['shown.bs.modal']);
  });

  it('preserves a single character suffix and the event detail', () => {
    const event = ngMocks.event('status.a', { detail: 1 });
    expect(event.type).toBe('status.a');
    expect((event as CustomEvent).detail).toBe(1);
  });

  it('dispatches the same dotted event when trigger supplies the detail', () => {
    const element = document.createElement('button');
    const details: number[] = [];
    element.addEventListener('status.a', event =>
      details.push((event as CustomEvent).detail),
    );
    ngMocks.trigger(element, 'status.a', { detail: 1 });
    expect(details).toEqual([1]);
  });
});
