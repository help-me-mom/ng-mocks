import {
  Component,
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
  Type,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockComponent,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Injectable()
@Directive({
  selector: '[resolutionProvider]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildDirective {
  public static constructions = 0;

  public constructor() {
    ChildDirective.constructions += 1;
  }

  public read(): string {
    return 'real directive';
  }
}

@NgModule({
  declarations: [ChildDirective],
  exports: [ChildDirective],
})
class ChildModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:provider recipes', () => {
  let retained: Type<ChildModule>;
  let valueModule: Type<object>;

  beforeEach(() => {
    // Only the retained import keeps the directive. Resolve each parent provider independently.
    ngMocks.globalKeep(ChildDirective);
    retained = MockModule(ChildModule);
    ngMocks.globalWipe(ChildDirective);
    ChildDirective.constructions = 0;

    @NgModule({
      imports: [retained],
      providers: [
        {
          provide: ChildDirective,
          useValue: { read: () => 'custom' },
        },
      ],
    })
    class ValueModule {}

    valueModule = ValueModule;
  });

  it('uses the imported class for a forward-referenced bare provider', () => {
    @NgModule({
      imports: [retained],
      providers: [forwardRef(() => ChildDirective)],
    })
    class ForwardProviderModule {}
    TestBed.configureTestingModule({
      imports: [MockModule(ForwardProviderModule)],
    });

    expect(ngMocks.get(ChildDirective).read()).toBe('real directive');
    expect(ChildDirective.constructions).toBe(1);
  });

  it('resolves a cached view provider after the forward reference is known', () => {
    @Component({
      selector: 'resolution-forward-view',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [forwardRef(() => ChildDirective)],
    })
    class ForwardView {}

    @NgModule({
      imports: [retained],
      declarations: [ForwardView],
      exports: [ForwardView],
    })
    class ForwardViewModule {}

    const cached = MockComponent(ForwardView);
    TestBed.configureTestingModule({
      imports: [MockModule(ForwardViewModule)],
    });
    const fixture = MockRender(
      '<resolution-forward-view></resolution-forward-view>',
    );
    const view = ngMocks.find(fixture, 'resolution-forward-view');
    expect(ngMocks.get(view, ChildDirective).read()).toBe(
      'real directive',
    );

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ declarations: [cached] });
    const isolated = TestBed.createComponent(cached);
    expect(
      ngMocks.get(isolated.debugElement, ChildDirective).read(),
    ).toBeUndefined();
  });

  it('shares a cached view provider lookup with its forwarded alias', () => {
    const alias = new InjectionToken<ChildDirective>('alias');
    let reads = 0;
    // A name lets Angular JIT stringify the bare provider without calling it.
    const resolveChild = () => {
      reads += 1;
      return ChildDirective;
    };
    const shared = forwardRef(resolveChild);
    @Component({
      selector: 'resolution-cached-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        shared,
        { provide: alias, useExisting: shared },
      ],
    })
    class CachedAliasView {}
    @NgModule({
      imports: [retained],
      declarations: [CachedAliasView],
      exports: [CachedAliasView],
    })
    class CachedAliasModule {}

    MockComponent(CachedAliasView);
    expect(reads).toBe(1);
    // The cache probe and the provider clone must make the same selection.
    const parent = MockModule(CachedAliasModule);
    expect(reads).toBe(2);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-cached-alias></resolution-cached-alias>',
    );
    const view = ngMocks.find(fixture, 'resolution-cached-alias');
    const child = ngMocks.get(view, ChildDirective);
    expect(ngMocks.get(view, alias)).toBe(child);
    expect(child.read()).toBe('real directive');
    expect(ChildDirective.constructions).toBe(1);
  });

  it('refreshes a cached view provider when its forward reference selects a service', () => {
    @Injectable()
    class ViewService {
      public read(): string {
        return 'real service';
      }
    }

    const alias = new InjectionToken<ViewService>('alias');
    let current: Type<object> = ChildDirective;
    const shared = forwardRef(() => current);
    @Component({
      selector: 'resolution-service-view',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        shared,
        { provide: alias, useExisting: shared },
      ],
    })
    class ServiceView {}
    @NgModule({
      imports: [retained],
      declarations: [ServiceView],
      exports: [ServiceView],
    })
    class ServiceViewModule {}

    MockComponent(ServiceView);
    // The cached view still provides the directive selected by the first call.
    current = ViewService;
    TestBed.configureTestingModule({
      imports: [MockModule(ServiceViewModule)],
    });
    const fixture = MockRender(
      '<resolution-service-view></resolution-service-view>',
    );
    const view = ngMocks.find(fixture, 'resolution-service-view');
    const service = ngMocks.get(view, ViewService);
    expect(ngMocks.get(view, alias)).toBe(service);
    expect(service.read()).toBeUndefined();
    expect(
      ngMocks.get(view, ChildDirective, undefined),
    ).toBeUndefined();
    expect(ChildDirective.constructions).toBe(0);
  });

  it('reuses the cached class when a forwarded self alias stays the same', () => {
    const alias = new InjectionToken<object>('alias');
    @Component({
      selector: 'resolution-stable-view',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        { provide: alias, useExisting: forwardRef(() => StableView) },
      ],
    })
    class StableView {}
    @NgModule({
      declarations: [StableView],
      exports: [StableView],
    })
    class StableModule {}

    const cached = MockComponent(StableView);
    TestBed.configureTestingModule({
      imports: [MockModule(StableModule)],
    });
    const fixture = MockRender(
      '<resolution-stable-view></resolution-stable-view>',
    );
    const view = ngMocks.find(fixture, 'resolution-stable-view');
    expect(view.injector.get(cached)).toBe(view.componentInstance);
    expect(ngMocks.get(view, alias)).toBe(view.componentInstance);
  });

  it('refreshes a forwarded self alias when the provider now selects a service', () => {
    @Injectable()
    class LocalService {}
    const alias = new InjectionToken<object>('alias');
    let current: Type<object>;
    @Component({
      selector: 'resolution-self-view',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        LocalService,
        { provide: alias, useExisting: forwardRef(() => current) },
      ],
    })
    class SelfView {}
    @NgModule({
      declarations: [SelfView],
      exports: [SelfView],
    })
    class SelfModule {}

    current = SelfView;
    MockComponent(SelfView);
    current = LocalService;
    TestBed.configureTestingModule({
      imports: [MockModule(SelfModule)],
    });
    const fixture = MockRender(
      '<resolution-self-view></resolution-self-view>',
    );
    const view = ngMocks.find(fixture, 'resolution-self-view');
    expect(ngMocks.get(view, alias)).toBe(
      ngMocks.get(view, LocalService),
    );
    expect(ngMocks.get(view, alias)).not.toBe(view.componentInstance);
  });

  it('checks a cached alias supplied by an inherited getter', () => {
    @Injectable()
    class LocalService {}
    const alias = new InjectionToken<object>('alias');
    let current: Type<object>;
    const shared = forwardRef(() => current);
    class Recipe {
      public provide = alias;

      public get useExisting(): Type<object> {
        return shared;
      }
    }

    @Component({
      selector: 'resolution-inherited-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [LocalService, new Recipe()],
    })
    class AliasView {}
    @NgModule({
      declarations: [AliasView],
      exports: [AliasView],
    })
    class AliasModule {}

    current = AliasView;
    MockComponent(AliasView);
    current = LocalService;
    TestBed.configureTestingModule({
      imports: [MockModule(AliasModule)],
    });
    const fixture = MockRender(
      '<resolution-inherited-alias></resolution-inherited-alias>',
    );
    const view = ngMocks.find(fixture, 'resolution-inherited-alias');
    expect(ngMocks.get(view, alias)).toBe(
      ngMocks.get(view, LocalService),
    );
  });

  it('mocks a value without constructing the imported directive', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(valueModule)],
    });

    expect(ngMocks.get(ChildDirective).read()).toBeUndefined();
    expect(ChildDirective.constructions).toBe(0);
  });

  it('mocks the value with an explicit builder mock', async () => {
    await MockBuilder().mock(valueModule).mock(ChildDirective);

    expect(ngMocks.get(ChildDirective).read()).toBeUndefined();
    expect(ChildDirective.constructions).toBe(0);
  });

  it('keeps the original value independently of the directive class', async () => {
    await MockBuilder().mock(valueModule).keep(ChildDirective);

    expect(ngMocks.get(ChildDirective).read()).toBe('custom');
    expect(ChildDirective.constructions).toBe(0);
  });

  it('mocks a class provider with explicit dependencies', async () => {
    @NgModule({
      imports: [retained],
      providers: [
        {
          provide: ChildDirective,
          useClass: ChildDirective,
          deps: [],
        },
      ],
    })
    class ExplicitDepsModule {}

    await MockBuilder().mock(ExplicitDepsModule).mock(ChildDirective);
    expect(ngMocks.get(ChildDirective).read()).toBeUndefined();
    expect(ChildDirective.constructions).toBe(0);
  });

  it('mocks a class provider with implicit dependencies', async () => {
    @NgModule({
      imports: [retained],
      providers: [
        { provide: ChildDirective, useClass: ChildDirective },
      ],
    })
    class ImplicitDepsModule {}

    await MockBuilder().mock(ImplicitDepsModule).mock(ChildDirective);
    expect(ngMocks.get(ChildDirective).read()).toBeUndefined();
    expect(ChildDirective.constructions).toBe(0);
  });
});
