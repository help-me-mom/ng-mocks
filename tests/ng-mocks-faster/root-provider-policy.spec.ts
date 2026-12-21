import { Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class FakeService {
  public readonly name = 'fake';
}

/**
 * ngMocks.faster reuses the root service while the global policy stays the same.
 * A new global mock must take effect even after the first TestBed injection.
 */
describe('ngMocks.faster:root provider policy', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  afterEach(() => {
    ngMocks.globalWipe(FakeService);
  });

  it('applies a new global mock to a root service outside the module graph', async () => {
    const builder = MockBuilder();
    await builder;
    const original = ngMocks.get(FakeService);
    expect(ngMocks.get(FakeService).name).toBe('fake');
    TestBed.resetTestingModule();

    await builder;
    expect(ngMocks.get(FakeService)).toBe(original);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    ngMocks.globalMock(FakeService);
    await builder;
    expect(ngMocks.get(FakeService).name).toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      'ngMocks.faster has zero effect due to changes in testing module between runs',
    );
  });
});
