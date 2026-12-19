import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockProvider, MockService, ngMocks } from 'ng-mocks';

let calls = 0;

function LegacyService() {
  calls += 1;
}

function format() {
  return 'original';
}

describe('MockProvider:static decorators', () => {
  it('preserves the prototype of a downlevel injectable without calling it', () => {
    calls = 0;
    // The static decorator is the only class metadata on this constructor.
    Object.assign(LegacyService, {
      decorators: [{ type: Injectable }],
    });
    TestBed.configureTestingModule({
      providers: [MockProvider(LegacyService)],
    });

    const instance = ngMocks.get<object>(LegacyService);
    expect(instance instanceof LegacyService).toBe(true);
    expect(calls).toBe(0);
  });

  it('keeps a callback with unrelated decorators callable', () => {
    Object.assign(format, { decorators: ['trim'] });

    const mock = MockService<typeof format>(format);
    expect(mock()).toBeUndefined();
    expect(format()).toBe('original');
  });
});
