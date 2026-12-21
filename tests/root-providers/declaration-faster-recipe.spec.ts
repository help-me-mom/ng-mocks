import { Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {}

@Injectable()
class Client {
  public constructor(public readonly root: RootService) {}
}

const CLIENT = new InjectionToken<Client>('client');

/**
 * An unset alias leaves the factory active.
 * Check that ngMocks.faster returns the original client without calling the factory again.
 */
describe('root-providers:faster recipe reuse', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses an unchanged factory with an unset alias after reset', async () => {
    let calls = 0;
    const builder = MockBuilder().provide({
      provide: CLIENT,
      useExisting: undefined,
      useFactory: () => {
        calls += 1;
        return new Client(new RootService());
      },
    });
    await builder;
    const first = TestBed.inject(CLIENT);
    TestBed.resetTestingModule();

    await builder;
    expect(TestBed.inject(CLIENT)).toBe(first);
    expect(calls).toBe(1);
  });
});
