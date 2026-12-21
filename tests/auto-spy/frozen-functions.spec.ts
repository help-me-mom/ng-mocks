import { TestBed } from '@angular/core/testing';

import { MockProvider, MockService, ngMocks } from 'ng-mocks';

class Store {
  public read(): string {
    return 'real';
  }
}

/**
 * An autoSpy factory can return a frozen function that cannot accept new properties.
 * Check that stubbing preserves the spy and that callable mocks keep their own mocked methods.
 * Shared fields must point to one mock, while separate services need independent spies.
 */
describe('auto-spy:frozen functions', () => {
  beforeEach(() =>
    ngMocks.autoSpy(name => Object.freeze(() => name)),
  );
  afterEach(() => ngMocks.autoSpy('reset'));

  it('uses the frozen function returned for a provider method', () => {
    TestBed.configureTestingModule({
      providers: [MockProvider(Store)],
    });
    const store = ngMocks.get(Store);
    expect(store.read()).toBe('Store.read');
    expect(Object.isFrozen(store.read)).toBe(true);
    const original = store.read;
    expect(ngMocks.stub(store, 'read')).toBe(original);
    expect(store.read).toBe(original);
  });

  it('keeps the callable and its method when the factory returns a frozen function', () => {
    const lookup = Object.assign((key: string) => key, {
      clear: () => 'real',
    });

    const mock = MockService<typeof lookup>(lookup, 'lookup');
    expect(mock('name')).toBe('func:lookup');
    expect(mock.clear()).toBe('func:lookup.clear');
    expect(ngMocks.stub({ lookup: mock }, 'lookup')).toBe(mock);
    expect(lookup('name')).toBe('name');
    expect(lookup.clear()).toBe('real');
  });

  it('shares a callable mock across fields without sharing the original member', () => {
    const lookup = Object.assign((key: string) => key, {
      clear: () => 'real',
    });
    const source = { lookup, search: lookup };
    const mock = MockService<typeof source>(source, 'store');

    expect(mock.search).toBe(mock.lookup);
    expect(mock.search('name')).toBe('func:store.lookup');
    expect(mock.search.clear()).toBe('func:store.lookup.clear');
    expect(mock.lookup.clear).not.toBe(lookup.clear);
  });

  it('keeps independent frozen methods for separate service mocks', () => {
    const first = MockService(Store);
    const second = MockService(Store);
    expect(first.read()).toBe('Store.read');
    expect(second.read()).toBe('Store.read');
    expect(first.read).not.toBe(second.read);
  });
});
