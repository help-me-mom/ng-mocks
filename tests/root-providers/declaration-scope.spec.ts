import {
  Component,
  Inject,
  inject,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, ngMocks } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class SharedService {
  public readonly name = 'shared';
}

@Injectable({ providedIn: 'root' })
class NestedDependency {
  public readonly name = 'nested';
}

@Injectable({ providedIn: 'root' })
class NestedService {
  public readonly dependency = inject(NestedDependency);
}

interface FactoryValue {
  shared: SharedService;
  nested: NestedDependency;
}

const FACTORY_VALUE = new InjectionToken<FactoryValue>(
  'scoped factory value',
);

@Component({
  selector: 'root-policy-factory-owner',
  standalone: true,
  template: '',
})
class FactoryOwnerComponent {
  // Angular must resolve the factory before the constructor's direct service.
  public constructor(
    @Inject(FACTORY_VALUE) public readonly value: FactoryValue,
    public readonly shared: SharedService,
  ) {}
}

@Component({
  selector: 'root-policy-owner',
  standalone: true,
  template: '',
})
class OwnerComponent {
  public readonly shared = inject(SharedService);
  public readonly nested = inject(NestedService);
}

@Component({
  selector: 'root-policy-neighbor',
  standalone: true,
  template: '',
})
class NeighborComponent {
  public readonly shared = inject(SharedService);
}

describe('root-providers:declaration-scope', () => {
  afterEach(() => ngMocks.defaultMock(SharedService));

  it('keeps only the direct roots of the configured component', async () => {
    await MockBuilder([NestedService, NeighborComponent]).keep(
      OwnerComponent,
      { rootDependencies: 'keep' },
    );

    // The neighbor requests the shared token before the configured component.
    const neighbor =
      TestBed.createComponent(NeighborComponent).componentInstance;
    const owner =
      TestBed.createComponent(OwnerComponent).componentInstance;

    expect(isMockOf(neighbor.shared, SharedService)).toBe(true);
    expect(owner.shared.name).toBe('shared');
    expect(owner.shared).not.toBe(neighbor.shared);

    // The kept service has its own factory and its own unconfigured dependency.
    expect(owner.nested).toBe(TestBed.inject(NestedService));
    expect(isMockOf(owner.nested.dependency, NestedDependency)).toBe(
      true,
    );
    expect(owner.nested.dependency.name).toBeUndefined();
  });

  it('reuses one mock when an unconfigured consumer follows a scoped mock', async () => {
    let mockCreations = 0;
    ngMocks.defaultMock(SharedService, () => {
      mockCreations += 1;
    });
    await MockBuilder(NeighborComponent).keep(OwnerComponent, {
      rootDependencies: 'mock',
    });

    const owner =
      TestBed.createComponent(OwnerComponent).componentInstance;
    const neighbor =
      TestBed.createComponent(NeighborComponent).componentInstance;

    expect(isMockOf(owner.shared, SharedService)).toBe(true);
    expect(neighbor.shared).toBe(owner.shared);
    expect(mockCreations).toBe(1);
  });

  it('keeps the shared root when the constructor resolves a factory first', async () => {
    await MockBuilder(NeighborComponent)
      .keep(FactoryOwnerComponent, { rootDependencies: 'keep' })
      .provide({
        provide: FACTORY_VALUE,
        useFactory: (
          shared: SharedService,
          nested: NestedDependency,
        ) => ({ shared, nested }),
        deps: [SharedService, NestedDependency],
      });

    const owner = TestBed.createComponent(
      FactoryOwnerComponent,
    ).componentInstance;
    const neighbor =
      TestBed.createComponent(NeighborComponent).componentInstance;

    expect(owner.shared.name).toBe('shared');
    expect(owner.value.shared).toBe(owner.shared);
    expect(isMockOf(owner.value.nested, NestedDependency)).toBe(true);
    expect(isMockOf(neighbor.shared, SharedService)).toBe(true);
    expect(neighbor.shared).not.toBe(owner.shared);
  });
});
