import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  isNgDef,
  MockInstance,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

/**
 * Caching metadata on a frozen service class could prevent MockProvider from creating a mock.
 * Check that isNgDef and isMockOf recognize it and that MockInstance changes only the mock.
 */
describe('MockProvider:frozen service', () => {
  MockInstance.scope();

  it('recognizes the injectable and its mock without writing to the class', () => {
    @Injectable()
    class FrozenService {
      public read() {
        return 'real';
      }
    }

    Object.freeze(FrozenService);
    TestBed.configureTestingModule({
      providers: [MockProvider(FrozenService)],
    });
    const mock = ngMocks.get(FrozenService);

    expect(isNgDef(FrozenService, 'i')).toBe(true);
    expect(isMockOf(mock, FrozenService, 'i')).toBe(true);
    expect(mock.read()).toBeUndefined();
  });

  it('applies an instance customization to a frozen injectable', () => {
    @Injectable()
    class FrozenService {
      public read() {
        return 'real';
      }
    }

    Object.freeze(FrozenService);
    MockInstance(FrozenService, 'read', () => 'custom');
    TestBed.configureTestingModule({
      providers: [MockProvider(FrozenService)],
    });

    expect(ngMocks.get(FrozenService).read()).toBe('custom');
    expect(new FrozenService().read()).toBe('real');
  });
});
