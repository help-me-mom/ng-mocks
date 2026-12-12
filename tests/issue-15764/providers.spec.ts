import {
  Component,
  Directive,
  forwardRef,
  Injectable,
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
