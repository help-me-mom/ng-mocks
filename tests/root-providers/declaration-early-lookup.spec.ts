import { Component, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {}

@Component({ standalone: true, template: '' })
class Consumer {
  public readonly service = inject(RootService);
  public readonly repeated = inject(RootService);
}

describe('root-providers:early lookup', () => {
  it('applies the local mock even after an unrelated TestBed lookup', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(Consumer, { rootDependencies: 'mock' });

    const early = TestBed.inject(RootService);
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(isMockOf(early, RootService)).toBe(false);
    expect(isMockOf(target.service, RootService)).toBe(true);
    expect(target.repeated).toBe(target.service);
    expect(TestBed.inject(RootService)).toBe(target.service);
  });

  it('applies the test-wide mock to fields after an unrelated TestBed lookup', async () => {
    await MockBuilder().mock(NG_MOCKS_ROOT_PROVIDERS).keep(Consumer);

    const early = TestBed.inject(RootService);
    const target =
      TestBed.createComponent(Consumer).componentInstance;
    expect(isMockOf(early, RootService)).toBe(false);
    expect(isMockOf(target.service, RootService)).toBe(true);
    expect(target.repeated).toBe(target.service);
    expect(TestBed.inject(RootService)).toBe(target.service);
  });
});
