import {
  Component,
  inject,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {
  readonly value = 'real';
}

@Injectable()
class LocalService {
  readonly root = inject(RootService);
}

@Component({
  selector: 'root-policy-owner',
  template: '',
  standalone: true,
  providers: [LocalService],
})
class OwnerComponent {
  readonly local = inject(LocalService);
  readonly direct = inject(RootService);
}

const PARENT_VALUE = new InjectionToken<RootService>(
  'ancestor factory',
);
const VIEW_VALUE = new InjectionToken<RootService>('view factory');

@Component({
  selector: 'root-policy-child',
  standalone: true,
  template: '',
  viewProviders: [
    { provide: VIEW_VALUE, useFactory: () => inject(RootService) },
  ],
})
class ChildComponent {
  readonly ancestor = inject(PARENT_VALUE);
  readonly view = inject(VIEW_VALUE);
  readonly direct = inject(RootService);
}

@Component({
  imports: [ChildComponent],
  standalone: true,
  template: '<root-policy-child></root-policy-child>',
  providers: [
    { provide: PARENT_VALUE, useFactory: () => inject(RootService) },
  ],
})
class HostComponent {}

@Component({
  selector: 'root-policy-consumer',
  standalone: true,
  template: '',
})
class ConsumerComponent {
  public readonly direct = inject(RootService);
}

@Component({
  selector: 'root-policy-sibling',
  standalone: true,
  template: '',
  providers: [{ provide: RootService, useValue: { value: 'local' } }],
})
class SiblingComponent {
  public readonly direct = inject(RootService);
}

describe('root-providers:declaration-node-providers', () => {
  afterEach(() => ngMocks.globalWipe(LocalService));

  it('ignores a sibling node provider when automatically mocking roots', async () => {
    await MockBuilder(ConsumerComponent).keep(SiblingComponent, {
      shallow: false,
    });

    const consumer =
      TestBed.createComponent(ConsumerComponent).componentInstance;
    expect(isMockOf(consumer.direct, RootService)).toBe(true);
    expect(consumer.direct).toBe(TestBed.inject(RootService));
    expect(
      TestBed.createComponent(SiblingComponent).componentInstance
        .direct.value,
    ).toBe('local');
  });

  it('keeps the supplied root separate from a sibling node provider', async () => {
    const supplied = { value: 'supplied' };
    await MockBuilder(ConsumerComponent)
      .keep(SiblingComponent, { shallow: false })
      .provide({ provide: RootService, useValue: supplied });

    const consumer =
      TestBed.createComponent(ConsumerComponent).componentInstance;
    expect(supplied).toBe(consumer.direct);
    expect(
      TestBed.createComponent(SiblingComponent).componentInstance
        .direct.value,
    ).toBe('local');
  });

  it('mocks the local provider independently of the supplied root value', async () => {
    const supplied = { root: new RootService() };
    ngMocks.globalMock(LocalService);
    await MockBuilder()
      .keep(OwnerComponent, { shallow: false })
      .provide({ provide: LocalService, useValue: supplied });

    const target =
      TestBed.createComponent(OwnerComponent).componentInstance;
    expect(isMockOf(target.local, LocalService)).toBe(true);
    expect(TestBed.inject(LocalService)).toBe(supplied);
  });

  it('updates the local provider after a build and preserves the supplied root value', async () => {
    const supplied = { root: new RootService() };
    const builder = MockBuilder()
      .keep(OwnerComponent, { shallow: false })
      .provide({ provide: LocalService, useValue: supplied });
    builder.build();

    ngMocks.globalMock(LocalService);
    await builder;

    const target =
      TestBed.createComponent(OwnerComponent).componentInstance;
    expect(isMockOf(target.local, LocalService)).toBe(true);
    expect(TestBed.inject(LocalService)).toBe(supplied);
  });

  it('applies the declaration setting to its direct request and preserves the component provider factory scope', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(OwnerComponent, { rootDependencies: 'mock' });

    const root = TestBed.inject(RootService);
    const owner =
      TestBed.createComponent(OwnerComponent).componentInstance;
    expect(root.value).toBe('real');
    expect(isMockOf(owner.direct, RootService)).toBe(true);
    expect(owner.local.root).toBe(root);
  });

  it('resolves ancestor providers and view providers in their own factories', async () => {
    await MockBuilder()
      .keep(HostComponent, { shallow: false })
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(ChildComponent, { rootDependencies: 'mock' });

    const child = ngMocks.findInstance(
      MockRender(HostComponent),
      ChildComponent,
    );
    const root = TestBed.inject(RootService);
    expect(child.ancestor).toBe(root);
    expect(child.view).toBe(root);
    expect(isMockOf(child.direct, RootService)).toBe(true);
  });

  it('ignores a sibling node provider for a direct root mock', async () => {
    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(SiblingComponent, { shallow: false })
      .keep(OwnerComponent, {
        shallow: false,
        rootDependencies: 'mock',
      });
    expect(
      TestBed.createComponent(SiblingComponent).componentInstance
        .direct.value,
    ).toBe('local');
    expect(TestBed.inject(RootService).value).toBe('real');
    const owner =
      TestBed.createComponent(OwnerComponent).componentInstance;
    expect(owner.direct).not.toBe(TestBed.inject(RootService));
    expect(isMockOf(owner.direct, RootService)).toBe(true);
    expect(owner.local.root).toBe(TestBed.inject(RootService));
  });
});
