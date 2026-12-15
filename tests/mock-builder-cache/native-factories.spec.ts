import { Injectable } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

let constructed = 0;

@Injectable({ providedIn: 'root' })
class RootDependency {
  public readonly instance = ++constructed;

  public name(): string {
    return 'dependency';
  }
}

@Injectable({
  providedIn: 'root',
  useFactory: () => ({ origin: 'factory' }),
})
class FactoryTarget {
  public readonly origin: string = 'class';
  public constructor(public readonly unused: RootDependency) {}
}

describe('MockBuilder:native factories', () => {
  // Only Ivy exposes the class factory separately from the injectable factory.
  if (!('ɵfac' in FactoryTarget)) {
    it('uses the native factory when the class factory is unavailable', async () => {
      await MockBuilder().keep(FactoryTarget);
      expect(ngMocks.get(FactoryTarget).origin).toBe('factory');
    });

    return;
  }

  it('skips the unused constructor of a directly kept root factory', async () => {
    await MockBuilder().keep(FactoryTarget);
    expect(ngMocks.get(FactoryTarget).origin).toBe('factory');
    expect(ngMocks.get(RootDependency).name()).toBe('dependency');
    expect(constructed).toBe(1);
  });
});
