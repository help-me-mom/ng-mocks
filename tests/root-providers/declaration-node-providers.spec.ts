import {
  Component,
  inject,
  Injectable,
  InjectionToken,
  NgModule,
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

@NgModule({
  providers: [
    { provide: RootService, useValue: { value: 'module' } },
  ],
})
class ServiceModule {}

describe('root-providers:declaration-node-providers', () => {
  afterEach(() => ngMocks.globalWipe(LocalService));

  it('limits a scoped keep to the component constructor', async () => {
    @Injectable()
    class ViewService {
      public constructor(public readonly root: RootService) {}
    }

    const view = new InjectionToken<ViewService>('view');
    @Component({
      selector: 'root-policy-view',
      standalone: true,
      template: '',
      viewProviders: [{ provide: view, useClass: ViewService }],
    })
    class ViewComponent {
      public constructor(public readonly root: RootService) {}
    }

    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(ViewComponent, { rootDependencies: 'keep' });
    const fixture = TestBed.createComponent(ViewComponent);

    expect(fixture.componentInstance.root.value).toBe('real');
    const local = fixture.debugElement.injector.get(view);
    expect(isMockOf(local.root, RootService)).toBe(true);
  });

  it('honors a precise root mock without a sibling provider', async () => {
    const supplied = new RootService();
    await MockBuilder(ConsumerComponent).mock(RootService, supplied, {
      precise: true,
    });

    expect(TestBed.inject(RootService)).toBe(supplied);
    const consumer =
      TestBed.createComponent(ConsumerComponent).componentInstance;
    expect(consumer.direct).toBe(supplied);
  });

  it('honors a precise root mock with a sibling provider', async () => {
    const supplied = new RootService();
    await MockBuilder(ConsumerComponent)
      .keep(SiblingComponent, { shallow: false })
      .mock(RootService, supplied, { precise: true });

    expect(TestBed.inject(RootService)).toBe(supplied);
    const consumer =
      TestBed.createComponent(ConsumerComponent).componentInstance;
    expect(consumer.direct).toBe(supplied);
    // The explicit mock also replaces the sibling's own provider.
    const sibling =
      TestBed.createComponent(SiblingComponent).componentInstance;
    expect(sibling.direct).toBe(supplied);
  });

  it('mocks a requested factory dependency with a sibling provider', async () => {
    await MockBuilder()
      .keep(SiblingComponent, { shallow: false })
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: PARENT_VALUE,
        useFactory: (service: RootService) => service,
        deps: [RootService],
      });

    const service = TestBed.inject(PARENT_VALUE);
    expect(isMockOf(service, RootService)).toBe(true);
    expect(service).toBe(TestBed.inject(RootService));
    const sibling =
      TestBed.createComponent(SiblingComponent).componentInstance;
    expect(sibling.direct.value).toBe('local');
  });

  it('mocks a requested factory dependency without a sibling provider', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: PARENT_VALUE,
        useFactory: (service: RootService) => service,
        deps: [RootService],
      });

    const service = TestBed.inject(PARENT_VALUE);
    expect(isMockOf(service, RootService)).toBe(true);
    expect(service).toBe(TestBed.inject(RootService));
  });

  it('keeps the module provider when a sibling provides the same root token', async () => {
    await MockBuilder(ServiceModule)
      .keep(SiblingComponent, { shallow: false })
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .provide({
        provide: PARENT_VALUE,
        useFactory: (service: RootService) => service,
        deps: [RootService],
      });

    const service = TestBed.inject(PARENT_VALUE);
    expect(service.value).toBe('module');
    expect(service).toBe(TestBed.inject(RootService));
    const sibling =
      TestBed.createComponent(SiblingComponent).componentInstance;
    expect(sibling.direct.value).toBe('local');
  });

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

  it('mocks the root field of a local service when the component keeps its direct root', async () => {
    await MockBuilder()
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(OwnerComponent, { rootDependencies: 'keep' });

    // The local service requests the root before the component does.
    const owner =
      TestBed.createComponent(OwnerComponent).componentInstance;
    expect(isMockOf(owner.local.root, RootService)).toBe(true);
    expect(owner.local.root).toBe(TestBed.inject(RootService));
    expect(owner.direct.value).toBe('real');
  });

  it('uses the test-wide root mock inside ancestor and view factories', async () => {
    await MockBuilder()
      .keep(HostComponent, { shallow: false })
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(ChildComponent, { rootDependencies: 'keep' });

    const child = ngMocks.findInstance(
      MockRender(HostComponent),
      ChildComponent,
    );
    const root = TestBed.inject(RootService);
    expect(isMockOf(root, RootService)).toBe(true);
    expect(child.ancestor).toBe(root);
    expect(child.view).toBe(root);
    expect(child.direct.value).toBe('real');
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
