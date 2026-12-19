import { Injectable } from '@angular/core';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class EffectManager {
  public static constructed = 0;

  public constructor() {
    EffectManager.constructed += 1;
  }
}

@Injectable({ providedIn: 'root' })
class ConstructorTarget {
  public constructor(public readonly manager: EffectManager) {}
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15005
describe('issue-15005:constructor', () => {
  it('mocks a decorated root dependency that shares a private manager name', async () => {
    EffectManager.constructed = 0;
    await MockBuilder(ConstructorTarget);

    const target = ngMocks.findInstance(ConstructorTarget);
    expect(isMockOf(target.manager, EffectManager)).toBe(true);
    expect(EffectManager.constructed).toBe(0);
  });
});
