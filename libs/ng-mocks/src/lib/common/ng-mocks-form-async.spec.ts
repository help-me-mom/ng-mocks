import { EventManager } from '@angular/platform-browser';

import {
  observeInitialization,
  resetFormWrites,
} from './ng-mocks-form-listeners';

describe('ng-mocks async form listeners', () => {
  it('preserves the pending hook and restores the renderer without HTMLElement', async () => {
    // TestBed requires HTMLElement. Isolate the same boundary as the synchronous registration test.
    const descriptor = Object.getOwnPropertyDescriptor(
      window,
      'HTMLElement',
    )!;
    const original = EventManager.prototype.addEventListener;
    const pending = Promise.resolve('ready');
    let result: Promise<string>;
    try {
      Object.defineProperty(window, 'HTMLElement', {
        value: undefined,
      });
      result = observeInitialization({}, () => pending);
    } finally {
      Object.defineProperty(window, 'HTMLElement', descriptor);
      resetFormWrites();
    }
    expect(result).toBe(pending);
    expect(await result).toBe('ready');
    expect(EventManager.prototype.addEventListener).toBe(original);
  });
});
