import { CommonModule } from '@angular/common';
import {
  Component,
  inject,
  Injectable,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
} from 'ng-mocks';

let rootCalls = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    rootCalls += 1;
  }
}

@Component({
  selector: 'classic-field',
  standalone: false,
  template: '',
})
class TargetComponent {
  public readonly service = inject(RootService);
}

@NgModule({
  imports: [CommonModule],
  declarations: [TargetComponent],
  exports: [TargetComponent],
})
class FeatureModule {}

describe('root-providers:classic declaration', () => {
  beforeEach(() => {
    rootCalls = 0;
  });

  it('mocks a root injected in a field when the builder explicitly mocks roots', async () => {
    await MockBuilder(TargetComponent, FeatureModule).mock(
      NG_MOCKS_ROOT_PROVIDERS,
    );
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(isMockOf(target.service, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
    expect(TestBed.inject(RootService)).toBe(target.service);
  });

  it('keeps the root when the declaring module is kept', async () => {
    await MockBuilder(FeatureModule);
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(isMockOf(target.service, RootService)).toBe(false);
    expect(rootCalls).toBe(1);
    expect(TestBed.inject(RootService)).toBe(target.service);
  });

  it('still mocks the requested root when an unrelated imported module is kept', async () => {
    await MockBuilder(TargetComponent, FeatureModule)
      .keep(CommonModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(isMockOf(target.service, RootService)).toBe(true);
    expect(rootCalls).toBe(0);
    expect(TestBed.inject(RootService)).toBe(target.service);
  });

  it('keeps the root of an explicitly kept declaration in its kept module', async () => {
    await MockBuilder(TargetComponent).keep(FeatureModule);
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(isMockOf(target.service, RootService)).toBe(false);
    expect(rootCalls).toBe(1);
    expect(TestBed.inject(RootService)).toBe(target.service);
  });

  // The strict builder leaves undiscovered dependencies real by default, as in issue 14899.
  it('preserves the default field dependency when an unrelated imported module is kept', async () => {
    await MockBuilder(TargetComponent, FeatureModule).keep(
      CommonModule,
    );
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(isMockOf(target.service, RootService)).toBe(false);
    expect(rootCalls).toBe(1);
    expect(TestBed.inject(RootService)).toBe(target.service);
  });
});
