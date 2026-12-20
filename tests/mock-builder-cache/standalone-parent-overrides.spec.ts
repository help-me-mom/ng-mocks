import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const VALUE = new InjectionToken<string>('value');

@NgModule({})
class OriginalModule {}

@NgModule({ providers: [{ provide: VALUE, useValue: 'sibling' }] })
class SiblingModule {}

describe('MockBuilder:standalone parent overrides', () => {
  let reads = 0;
  @NgModule({
    providers: [
      {
        get provide() {
          reads += 1;
          return VALUE;
        },
        useValue: 'removed',
      },
    ],
  })
  class RemovedModule {}

  @Component({
    standalone: true,
    imports: [RemovedModule],
    template: '',
  })
  class TargetComponent {}

  @NgModule({ imports: [TargetComponent] })
  class FeatureModule {}

  afterEach(ngMocks.reset);

  it('skips removed providers inside a kept module', () => {
    TestBed.overrideComponent(TargetComponent, {
      remove: { imports: [RemovedModule] },
    });
    const before = reads;
    MockBuilder().keep(FeatureModule).build();
    expect(reads).toBe(before);
  });

  it('skips removed providers inside a replacement module', () => {
    TestBed.overrideComponent(TargetComponent, {
      remove: { imports: [RemovedModule] },
    });
    const before = reads;
    MockBuilder().replace(OriginalModule, FeatureModule).build();
    expect(reads).toBe(before);
  });

  it('mocks a sibling provider when the replacement no longer supplies its token', async () => {
    TestBed.overrideComponent(TargetComponent, {
      set: { imports: [] },
    });
    await MockBuilder()
      .replace(OriginalModule, FeatureModule)
      .mock(SiblingModule);
    expect(ngMocks.get(VALUE)).toBe('');
  });
});
