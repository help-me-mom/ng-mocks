import {
  Component,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

import {
  isMockOf,
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

let constructions = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    constructions += 1;
  }
}

@Injectable()
class TargetService {
  public constructor(public readonly root: RootService) {}
}

const SERVICE = new InjectionToken<TargetService>('service');
const MODULE_VALUE = new TargetService(new RootService());

@NgModule({
  providers: [{ provide: SERVICE, useValue: MODULE_VALUE }],
})
class TargetModule {}

@Component({
  selector: 'target-factory',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  providers: [
    {
      provide: SERVICE,
      useFactory: (root: RootService) => new TargetService(root),
      deps: [RootService],
    },
  ],
})
class FactoryComponent {}

@Component({
  selector: 'target-class',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  viewProviders: [{ provide: SERVICE, useClass: TargetService }],
})
class ClassComponent {}

@Component({
  selector: 'target-bare',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  providers: [TargetService],
})
class BareComponent {}

@Component({
  selector: 'target-view-value',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  viewProviders: [{ provide: TargetService, useValue: MODULE_VALUE }],
})
class ViewValueComponent {}

describe('MockBuilder:node dependencies', () => {
  beforeEach(() => {
    constructions = 0;
  });

  it('resolves factory dependencies when the same token is in an earlier module', async () => {
    await MockBuilder().keep(TargetModule).keep(FactoryComponent);
    const fixture = MockRender(FactoryComponent);

    expect(ngMocks.get(SERVICE)).toBe(MODULE_VALUE);
    expect(
      isMockOf(ngMocks.get(fixture.point, SERVICE).root, RootService),
    ).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves factory dependencies when the same token is in a later module', async () => {
    await MockBuilder().keep(FactoryComponent).keep(TargetModule);
    const fixture = MockRender(FactoryComponent);

    expect(ngMocks.get(SERVICE)).toBe(MODULE_VALUE);
    expect(
      isMockOf(ngMocks.get(fixture.point, SERVICE).root, RootService),
    ).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a kept factory on a generated component mock', async () => {
    await MockBuilder().mock(FactoryComponent).keep(SERVICE);
    const fixture = MockRender(FactoryComponent);
    const local = ngMocks.get(fixture.point, SERVICE);

    expect(
      isMockOf(fixture.point.componentInstance, FactoryComponent),
    ).toBe(true);
    expect(isMockOf(local.root, RootService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a kept view class on a generated component mock', async () => {
    await MockBuilder().mock(ClassComponent).keep(SERVICE);
    const fixture = MockRender(ClassComponent);
    const local = ngMocks.get(fixture.point, SERVICE);

    expect(
      isMockOf(fixture.point.componentInstance, ClassComponent),
    ).toBe(true);
    expect(isMockOf(local.root, RootService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a bare node class when the module supplies a value for its token', async () => {
    await MockBuilder()
      .keep(BareComponent)
      .provide({ provide: TargetService, useValue: MODULE_VALUE });
    const fixture = MockRender(BareComponent);
    const local = ngMocks.get(fixture.point, TargetService);

    expect(ngMocks.get(TargetService)).toBe(MODULE_VALUE);
    expect(local).not.toBe(MODULE_VALUE);
    expect(isMockOf(local.root, RootService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a bare node class without a matching module provider', async () => {
    await MockBuilder().keep(BareComponent);
    const fixture = MockRender(BareComponent);
    const local = ngMocks.get(fixture.point, TargetService);

    expect(isMockOf(local.root, RootService)).toBe(true);
    expect(constructions).toBe(0);
  });

  // Ivy constructs the token class on the node even when TestBed supplies a value.
  if ('ɵfac' in TargetService) {
    it('resolves a node constructor provider independently of the module value', async () => {
      @Component({
        selector: 'target-constructor',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        template: '',
        providers: [{ provide: TargetService }],
      })
      class ConstructorComponent {}

      await MockBuilder()
        .keep(ConstructorComponent)
        .provide({ provide: TargetService, useValue: MODULE_VALUE });
      const fixture = MockRender(ConstructorComponent);
      const local = ngMocks.get(fixture.point, TargetService);

      expect(ngMocks.get(TargetService)).toBe(MODULE_VALUE);
      expect(local).not.toBe(MODULE_VALUE);
      expect(isMockOf(local.root, RootService)).toBe(true);
      expect(constructions).toBe(0);
    });
  }

  it('skips the constructor of a node class supplied as a value', async () => {
    @Component({
      selector: 'target-value',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: TargetService, useValue: MODULE_VALUE }],
    })
    class ValueComponent {}

    await MockBuilder().keep(ValueComponent);
    const fixture = MockRender(ValueComponent);

    expect(ngMocks.get(fixture.point, TargetService)).toBe(
      MODULE_VALUE,
    );
    expect(isMockOf(ngMocks.get(RootService), RootService)).toBe(
      false,
    );
    expect(constructions).toBe(1);
  });

  it('resolves a replacement module class independently of a view value', async () => {
    @NgModule({ providers: [TargetService] })
    class ReplacementModule {}

    await MockBuilder()
      .keep(ViewValueComponent)
      .replace(TargetModule, ReplacementModule)
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const fixture = MockRender(ViewValueComponent);

    expect(ngMocks.get(fixture.point, TargetService)).toBe(
      MODULE_VALUE,
    );
    expect(
      isMockOf(ngMocks.get(TargetService).root, RootService),
    ).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a wrapper class independently of a view value', async () => {
    await MockBuilder()
      .keep(ViewValueComponent)
      .keep({ ngModule: TargetModule, providers: [TargetService] })
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const fixture = MockRender(ViewValueComponent);

    expect(ngMocks.get(fixture.point, TargetService)).toBe(
      MODULE_VALUE,
    );
    expect(
      isMockOf(ngMocks.get(TargetService).root, RootService),
    ).toBe(true);
    expect(constructions).toBe(0);
  });

  it('keeps the node dependencies when the component is also a provider token', async () => {
    const supplied = new ClassComponent();
    await MockBuilder()
      .keep(ClassComponent)
      .provide({ provide: ClassComponent, useValue: supplied });
    const fixture = MockRender(ClassComponent);
    const local = ngMocks.get(fixture.point, SERVICE);

    expect(ngMocks.get(ClassComponent)).toBe(supplied);
    expect(fixture.point.componentInstance).not.toBe(supplied);
    expect(isMockOf(local.root, RootService)).toBe(true);
    expect(constructions).toBe(0);
  });

  it('resolves a view class independently of a module value', async () => {
    await MockBuilder().keep(TargetModule).keep(ClassComponent);
    const fixture = MockRender(ClassComponent);

    expect(ngMocks.get(SERVICE)).toBe(MODULE_VALUE);
    expect(
      isMockOf(ngMocks.get(fixture.point, SERVICE).root, RootService),
    ).toBe(true);
    expect(constructions).toBe(0);
  });
});
