import { CommonModule as AngularCommonModule } from '@angular/common';
import {
  APP_ID,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

import {
  isMockNgDef,
  isMockOf,
  MockBuilder,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@NgModule({})
class CommonModule {
  public static constructed = 0;

  public constructor() {
    CommonModule.constructed += 1;
  }
}

@Injectable()
class EventManager {
  public static constructed = 0;

  public constructor() {
    EventManager.constructed += 1;
  }

  public listen(): string {
    return 'real';
  }
}

const GESTURES = new InjectionToken<string>('HammerGestureConfig');
const APPLICATION_ID = new InjectionToken<string>('AppId');

@NgModule({
  providers: [
    EventManager,
    { provide: GESTURES, useValue: 'gestures' },
    { provide: APPLICATION_ID, useValue: 'application' },
    { provide: APP_ID, useValue: 'framework' },
  ],
})
class TargetModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15005
describe('issue-15005', () => {
  it('only preserves the Angular CommonModule', () => {
    expect(isMockNgDef(MockModule(CommonModule), 'm')).toBe(true);
    expect(MockModule(AngularCommonModule)).toBe(AngularCommonModule);
  });

  it('does not construct an explicitly mocked application module', async () => {
    CommonModule.constructed = 0;
    await MockBuilder().mock(CommonModule);
    MockRender();

    expect(CommonModule.constructed).toBe(0);
  });

  it('mocks an application service named EventManager', async () => {
    EventManager.constructed = 0;
    await MockBuilder(null, TargetModule);

    const manager = ngMocks.findInstance(EventManager);
    expect(isMockOf(manager, EventManager)).toBe(true);
    expect(manager.listen()).toBeUndefined();
    expect(EventManager.constructed).toBe(0);
  });

  it('distinguishes tokens with the same description', async () => {
    await MockBuilder(null, TargetModule);

    expect(ngMocks.findInstance(GESTURES)).toBe('');
    expect(ngMocks.findInstance(APPLICATION_ID)).toBe('');
    expect(ngMocks.findInstance(APP_ID)).not.toBe('');
  });

  it('honors explicit overrides for both tokens', async () => {
    await MockBuilder(null, TargetModule)
      .keep(APPLICATION_ID)
      .mock(APP_ID, 'custom');

    expect(ngMocks.findInstance(APPLICATION_ID)).toBe('application');
    expect(ngMocks.findInstance(APP_ID)).toBe('custom');
  });
});
