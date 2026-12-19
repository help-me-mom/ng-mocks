import { Injectable } from '@angular/core';

import { isMockOf, MockService, ngMocks } from 'ng-mocks';

// A service can be called directly and also expose methods.
interface LookupService {
  (key: string): string;
  label: string;
}

@Injectable()
class LookupService {
  public read(): string {
    return 'real';
  }
}

describe('MockService:callable overrides', () => {
  it('mocks the methods of an existing callable service', () => {
    let calls = 0;
    const lookup = Object.assign((key: string) => key, {
      clear: () => (calls += 1),
    });

    const mock = MockService<typeof lookup>(lookup);
    expect(mock('name')).toBeUndefined();
    expect(mock.clear()).toBeUndefined();
    expect(calls).toBe(0);
    expect(lookup('name')).toBe('name');
    expect(lookup.clear()).toBe(1);
  });

  it('shares a method of a nested callable with the rest of the mock', () => {
    const clear = () => 'real';
    const lookup = Object.assign((key: string) => key, { clear });
    const service = { lookup, clear };
    const mock = MockService<typeof service>(service);

    expect(mock.lookup.clear).toBe(mock.clear);
    expect(mock.lookup.clear()).toBeUndefined();
    expect(service.clear()).toBe('real');
  });

  it('forwards calls and keeps the supplied members', () => {
    const calls: string[] = [];
    const overrides = Object.assign(
      (key: string) => {
        calls.push(key);
        return `mock:${key}`;
      },
      { label: 'supplied', read: () => 'custom' },
    );

    const mock = MockService<LookupService>(LookupService, overrides);

    expect(calls).toEqual([]);
    expect(mock('name')).toBe('mock:name');
    expect(calls).toEqual(['name']);
    expect(mock.read).toBe(overrides.read);
    expect(mock.label).toBe('supplied');
    expect(isMockOf(mock, LookupService, 'i')).toBe(true);
    expect(isMockOf(overrides, LookupService)).toBe(false);
    mock.label = 'changed';
    expect(overrides.label).toBe('supplied');
  });

  it('keeps the original mock identity when replacing the callback', () => {
    const mock = MockService<LookupService>(
      LookupService,
      Object.assign(() => 'first', { label: 'a' }),
    );
    const next = ngMocks.stub<LookupService>(
      mock,
      Object.assign(() => 'second', { label: 'b' }),
    );

    expect(mock('name')).toBe('first');
    expect(next('name')).toBe('second');
    expect(isMockOf(next, LookupService, 'i')).toBe(true);
  });

  it('adds prefixed method spies only to the callable mock', () => {
    const overrides = Object.assign(() => 'called', {
      label: 'test',
    });
    ngMocks.autoSpy(name => () => name);
    try {
      const mock = MockService<LookupService>(
        LookupService,
        overrides,
        'custom',
      );

      expect(mock('name')).toBe('called');
      expect(mock.read()).toBe('custom.read');
      expect('read' in overrides).toBe(false);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
