import { Injectable } from '@angular/core';
import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

describe('package entries:legacy faster', () => {
  ngMocks.faster();

  it('creates the spy cache with the Angular 5 ES5 collections', async () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      globalThis,
      'WeakSet',
    )!;
    try {
      Object.defineProperty(globalThis, 'WeakSet', {
        value: undefined,
      });
      await MockBuilder().mock(TargetService);
    } finally {
      Object.defineProperty(globalThis, 'WeakSet', descriptor);
    }

    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });
});
