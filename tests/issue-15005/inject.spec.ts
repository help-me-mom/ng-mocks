import { inject, Injectable } from '@angular/core';
import { EventManager as AngularEventManager } from '@angular/platform-browser';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class EventManager {
  public static constructed = 0;

  public constructor() {
    EventManager.constructed += 1;
  }
}

@Injectable({ providedIn: 'root' })
class EffectManager {}

@Injectable({ providedIn: 'root' })
class InjectTarget {
  public readonly manager = inject(EventManager);
  public readonly effects = inject(EffectManager);
  public readonly angular = inject(AngularEventManager);
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15005
describe('issue-15005:inject', () => {
  it('only preserves the Angular event manager during inject()', async () => {
    EventManager.constructed = 0;
    await MockBuilder(InjectTarget);

    const target = ngMocks.findInstance(InjectTarget);
    expect(isMockOf(target.manager, EventManager)).toBe(true);
    expect(isMockOf(target.effects, EffectManager)).toBe(true);
    expect(EventManager.constructed).toBe(0);
    expect(target.angular).toBe(
      ngMocks.findInstance(AngularEventManager),
    );
    expect(isMockOf(target.angular, AngularEventManager)).toBe(false);
  });
});
