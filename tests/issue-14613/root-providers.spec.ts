import {
  ApplicationRef,
  effect,
  inject,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

const LABEL = new InjectionToken<string>('', {
  providedIn: 'root',
  factory: () => 'real',
});

@Injectable({ providedIn: 'root' })
class TargetService {
  public readonly label = inject(LABEL);
  public called = false;

  public constructor() {
    effect(() => {
      this.called = true;
    });
  }
}

// @see https://github.com/help-me-mom/ng-mocks/issues/14613
describe('issue-14613:root providers', () => {
  it('runs root effects while mocking application tokens', async () => {
    await MockBuilder(TargetService).mock(NG_MOCKS_ROOT_PROVIDERS);

    const target = ngMocks.findInstance(TargetService);
    expect(isMockOf(target, TargetService)).toBe(false);
    expect(
      isMockOf(TestBed.inject(ApplicationRef), ApplicationRef),
    ).toBe(false);
    TestBed.flushEffects();

    expect(target.called).toBe(true);
    expect(target.label).toBeUndefined();
  });
});
