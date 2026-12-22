import { ngMocks } from 'ng-mocks';

/**
 * Custom event names can end with a word that also names a keyboard key.
 * Additional keyboard shortcuts must leave those event names and payloads intact.
 */
describe('ng-mocks-trigger:dotted keys', () => {
  it('sends a delete action only to the full event name', () => {
    const button = document.createElement('button');
    const events: string[] = [];
    button.addEventListener('item', event => events.push(event.type));
    button.addEventListener('item.delete', event => {
      events.push(event.type);
      expect((event as CustomEvent).detail).toBe(42);
    });
    ngMocks.trigger(button, 'item.delete', { detail: 42 });
    expect(events).toEqual(['item.delete']);
  });

  it('keeps the end of a custom event without a payload', () => {
    expect(ngMocks.event('upload.end').type).toBe('upload.end');
  });

  it('keeps the legacy shortcut keys on custom events', () => {
    const enter = ngMocks.event('shortcut.enter') as KeyboardEvent;
    expect(enter.type).toBe('shortcut');
    expect(enter.key).toBe('Enter');
    const functionKey = ngMocks.event(
      'shortcut.f12',
    ) as KeyboardEvent;
    expect(functionKey.type).toBe('shortcut');
    expect(functionKey.key).toBe('F12');
  });
});
