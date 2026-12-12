import {
  Component,
  Inject,
  Injectable,
  InjectionToken,
  Optional,
  Self,
  inject,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  isMockOf,
} from 'ng-mocks';

let leafConstructions = 0;

@Injectable({ providedIn: 'root' })
class Leaf {
  public constructor() {
    leafConstructions += 1;
  }
}

@Injectable({ providedIn: 'root' })
class Branch {
  public constructor(public readonly leaf: Leaf) {}
}

@Component({ selector: 'tree-owner', standalone: true, template: '' })
class TreeOwner {
  public constructor(public readonly branch: Branch) {}
}

@Injectable({ providedIn: 'root' })
class FieldBranch {
  public readonly leaf = inject(Leaf);
}

@Component({ standalone: true, template: '' })
class FieldTreeOwner {
  public readonly branch = inject(FieldBranch);
}

@Component({ standalone: true, template: '' })
class FieldLeafConsumer {
  public readonly leaf = inject(Leaf);
}

const FACTORY = new InjectionToken<Leaf>('root declaration factory');

@Component({
  selector: 'leaf-consumer',
  standalone: true,
  template: '',
})
class LeafConsumer {
  public constructor(public readonly leaf: Leaf) {}
}

@Component({ selector: 'self-owner', standalone: true, template: '' })
class SelfOwner {
  public constructor(
    @Self()
    @Optional()
    @Inject(Leaf)
    public readonly selfLeaf: Leaf | null,
    @Inject(FACTORY) public readonly factoryLeaf: Leaf,
  ) {}
}

@Component({
  selector: 'field-owner',
  standalone: true,
  template: '',
})
class FieldOwner {
  public readonly leaf = inject(Leaf);
  public readonly factoryLeaf = inject(FACTORY);
}

@Component({
  selector: 'factory-first-owner',
  standalone: true,
  template: '',
})
class FactoryFirstOwner {
  public readonly factoryLeaf = inject(FACTORY);
  public readonly leaf = inject(Leaf);
}

describe('root-providers:declaration-constructor-graph', () => {
  beforeEach(() => {
    leafConstructions = 0;
  });

  it('mocks a constructor grandchild before the direct keep is applied', async () => {
    await MockBuilder(TreeOwner).mock(NG_MOCKS_ROOT_PROVIDERS);

    expect(isMockOf(TestBed.inject(Leaf), Leaf)).toBe(true);
    expect(leafConstructions).toBe(0);
  });

  it('keeps the branch and preserves the test-wide mock of its constructor child', async () => {
    await MockBuilder(TreeOwner)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(TreeOwner, { rootDependencies: 'keep' });

    const owner =
      TestBed.createComponent(TreeOwner).componentInstance;
    expect(isMockOf(owner.branch, Branch)).toBe(false);
    expect(isMockOf(owner.branch.leaf, Leaf)).toBe(true);
    expect(owner.branch.leaf).toBe(TestBed.inject(Leaf));
    expect(leafConstructions).toBe(0);
  });

  it('mocks a nested field even when no constructor mentions it', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(FieldTreeOwner, { rootDependencies: 'keep' });

    const owner =
      TestBed.createComponent(FieldTreeOwner).componentInstance;
    expect(isMockOf(owner.branch, FieldBranch)).toBe(false);
    expect(isMockOf(owner.branch.leaf, Leaf)).toBe(true);
    expect(owner.branch.leaf).toBe(TestBed.inject(Leaf));
    expect(leafConstructions).toBe(0);
  });

  it('shares the nested field mock with a subsequent consumer', async () => {
    await MockBuilder(FieldLeafConsumer)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(FieldTreeOwner, { rootDependencies: 'keep' });

    const owner =
      TestBed.createComponent(FieldTreeOwner).componentInstance;
    const consumer =
      TestBed.createComponent(FieldLeafConsumer).componentInstance;
    expect(isMockOf(consumer.leaf, Leaf)).toBe(true);
    expect(owner.branch.leaf).toBe(consumer.leaf);
    expect(leafConstructions).toBe(0);
  });

  it('reuses an existing root mock inside a kept branch', async () => {
    await MockBuilder(FieldLeafConsumer)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(FieldTreeOwner, { rootDependencies: 'keep' });

    const consumer =
      TestBed.createComponent(FieldLeafConsumer).componentInstance;
    const owner =
      TestBed.createComponent(FieldTreeOwner).componentInstance;
    expect(isMockOf(consumer.leaf, Leaf)).toBe(true);
    expect(owner.branch.leaf).toBe(consumer.leaf);
    expect(leafConstructions).toBe(0);
  });

  it('does not turn an optional node-only constructor parameter into a shared root parameter', async () => {
    await MockBuilder(LeafConsumer)
      .keep(SelfOwner, { rootDependencies: 'keep' })
      .provide({
        provide: FACTORY,
        useFactory: (leaf: Leaf) => leaf,
        deps: [Leaf],
      });

    const owner =
      TestBed.createComponent(SelfOwner).componentInstance;
    expect(owner.selfLeaf).toBeNull();
    expect(owner.factoryLeaf).toBe(TestBed.inject(Leaf));
    expect(isMockOf(owner.factoryLeaf, Leaf)).toBe(true);
    expect(leafConstructions).toBe(0);
  });

  it('shares a kept field dependency with a factory first requested after the field is initialized', async () => {
    await MockBuilder(LeafConsumer)
      .keep(FieldOwner, { rootDependencies: 'keep' })
      .provide({
        provide: FACTORY,
        useFactory: (leaf: Leaf) => leaf,
        deps: [Leaf],
      });

    const owner =
      TestBed.createComponent(FieldOwner).componentInstance;
    expect(isMockOf(owner.leaf, Leaf)).toBe(false);
    expect(owner.factoryLeaf).toBe(owner.leaf);
    expect(isMockOf(TestBed.inject(Leaf), Leaf)).toBe(true);
    expect(leafConstructions).toBe(1);
  });

  it('resolves a factory before a later field through its own injector', async () => {
    await MockBuilder(LeafConsumer)
      .keep(FactoryFirstOwner, { rootDependencies: 'keep' })
      .provide({ provide: FACTORY, useFactory: () => inject(Leaf) });

    const owner =
      TestBed.createComponent(FactoryFirstOwner).componentInstance;
    expect(isMockOf(owner.leaf, Leaf)).toBe(false);
    expect(isMockOf(owner.factoryLeaf, Leaf)).toBe(true);
    expect(owner.factoryLeaf).toBe(TestBed.inject(Leaf));
    expect(leafConstructions).toBe(1);
  });

  it('shares an explicitly kept root with a factory created before the field', async () => {
    await MockBuilder(LeafConsumer)
      .keep(FactoryFirstOwner, { rootDependencies: 'keep' })
      .keep(Leaf)
      .provide({ provide: FACTORY, useFactory: () => inject(Leaf) });

    const owner =
      TestBed.createComponent(FactoryFirstOwner).componentInstance;
    expect(owner.factoryLeaf).toBe(owner.leaf);
    expect(owner.leaf).toBe(TestBed.inject(Leaf));
    expect(leafConstructions).toBe(1);
  });
});
