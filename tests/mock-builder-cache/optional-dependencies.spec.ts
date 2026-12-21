import {
  Component,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

let constructed = 0;

@Injectable({ providedIn: 'root' })
class RootDependency {
  public readonly instance = ++constructed;
}

@Injectable()
class TargetService {
  public constructor(public readonly dependency: RootDependency) {}
}

const SERVICE = new InjectionToken<TargetService>('service');
const supplied = new TargetService(new RootDependency());
const base = { provide: SERVICE, useClass: TargetService };
const recipe = { ...base, useFactory: () => supplied };

@NgModule({ providers: [recipe] })
class TargetModule {}

@Component({
  selector: 'target-service',
  template: '',
  ['standalone' as never]: false,
  providers: [recipe],
})
class TargetComponent {}

/**
 * Competing class, factory and value fields could hide a dependency that Angular injects.
 * Check direct, module and component providers against each engine's selected strategy.
 * Preserve a selected value and mock required root dependencies without constructing them.
 */
describe('MockBuilder:optional dependencies', () => {
  beforeEach(() => {
    constructed = 0;
  });

  it('mocks the root dependency only when the kept module provider constructs its class', async () => {
    await MockBuilder().mock(TargetModule).keep(SERVICE);

    const instance = ngMocks.get(SERVICE);
    if ('ɵmod' in TargetModule) {
      expect(instance).toBe(supplied);
    } else {
      expect(instance).not.toBe(supplied);
      expect(isMockOf(instance.dependency, RootDependency)).toBe(
        true,
      );
    }
    expect(constructed).toBe(0);
  });

  it('checks the class dependency of a directly supplied provider', async () => {
    await MockBuilder().provide(recipe);

    const instance = ngMocks.get(SERVICE);
    if ('ɵmod' in TargetModule) {
      expect(instance).toBe(supplied);
    } else {
      expect(instance).not.toBe(supplied);
      expect(isMockOf(instance.dependency, RootDependency)).toBe(
        true,
      );
    }
    expect(constructed).toBe(0);
  });

  it('checks the class dependency when a value overrides the recipe', async () => {
    await MockBuilder().provide({ ...base, useValue: supplied });

    const instance = ngMocks.get(SERVICE);
    if ('ɵmod' in TargetModule) {
      expect(instance).toBe(supplied);
    } else {
      expect(instance).not.toBe(supplied);
      expect(isMockOf(instance.dependency, RootDependency)).toBe(
        true,
      );
    }
    expect(constructed).toBe(0);
  });

  it('checks factory dependencies when a value overrides the recipe', async () => {
    const factory = {
      provide: SERVICE,
      useFactory: (dependency: RootDependency) =>
        new TargetService(dependency),
      deps: [RootDependency],
    };
    await MockBuilder().provide({ ...factory, useValue: supplied });

    const instance = ngMocks.get(SERVICE);
    if ('ɵmod' in TargetModule) {
      expect(instance).toBe(supplied);
    } else {
      expect(instance).not.toBe(supplied);
      expect(isMockOf(instance.dependency, RootDependency)).toBe(
        true,
      );
    }
    expect(constructed).toBe(0);
  });

  it('checks the class dependency of a component provider', async () => {
    await MockBuilder(TargetComponent);

    const point = MockRender(TargetComponent).point;
    const instance = ngMocks.get(point, SERVICE);
    if ('ɵcmp' in TargetComponent) {
      expect(instance).toBe(supplied);
    } else {
      expect(instance).not.toBe(supplied);
      expect(isMockOf(instance.dependency, RootDependency)).toBe(
        true,
      );
    }
    expect(constructed).toBe(0);
  });
});
