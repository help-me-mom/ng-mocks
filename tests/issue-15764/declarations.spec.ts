import {
  Component,
  Directive,
  Injectable,
  NgModule,
  Type,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockDirective,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'resolution-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'real child',
})
class ChildComponent {}

@Injectable()
@Directive({
  selector: '[resolutionChild]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildDirective {
  public read(): string {
    return 'real directive';
  }
}

@NgModule({
  declarations: [ChildComponent, ChildDirective],
  exports: [ChildComponent, ChildDirective],
})
class ChildModule {}

@NgModule({
  imports: [ChildModule],
  exports: [ChildComponent, ChildDirective],
  providers: [ChildComponent, ChildDirective],
})
class ParentModule {}

@Component({
  selector: 'resolution-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<resolution-child resolutionChild></resolution-child>',
})
class HostComponent {}

@NgModule({ imports: [ChildModule], declarations: [HostComponent] })
class HostModule {}

@Injectable()
class ViewService {
  public read(): string {
    return 'real service';
  }
}

@Component({
  selector: 'resolution-view',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  viewProviders: [ChildDirective, ViewService],
  template: '',
})
class ViewComponent {}

@Directive({
  selector: '[localResolution]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LocalDirective {}

@Component({
  selector: 'local-view',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  viewProviders: [LocalDirective],
})
class LocalView {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:declarations', () => {
  afterEach(() => {
    ngMocks.globalWipe(ChildComponent);
    ngMocks.globalWipe(ChildDirective);
  });

  it('uses the supplied directive mock when its source is also injectable', () => {
    @Component({
      selector: 'resolution-directive-host',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '<div resolutionChild></div>',
    })
    class DirectiveHost {}
    const mock = MockDirective(ChildDirective);
    TestBed.configureTestingModule({
      declarations: [DirectiveHost, mock],
    });

    const fixture = TestBed.createComponent(DirectiveHost);
    fixture.detectChanges();
    const element = ngMocks.find(fixture, '[resolutionChild]');
    expect(element.providerTokens).toContain(mock);
    expect(ngMocks.get(element, ChildDirective)).toBe(
      element.injector.get(mock),
    );
  });

  // The module injector has no host element or view.
  it('provides the imported component mock before rendering', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(ParentModule)],
    });
    const component = ngMocks.get(ChildComponent);
    if (!isMockOf(component, ChildComponent, 'c')) {
      throw new Error('Expected the imported component mock');
    }
    expect(() => component.__render('empty')).not.toThrow();
    expect(() => component.__hide('empty')).not.toThrow();
  });

  it('provides the imported directive mock before rendering', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(ParentModule)],
    });
    const directive = ngMocks.get(ChildDirective);
    if (!isMockOf(directive, ChildDirective, 'd')) {
      throw new Error('Expected the imported directive mock');
    }
    expect(directive.__isStructural).toBe(false);
    expect(directive.__element).toBeUndefined();
    expect(directive.__template).toBeUndefined();
    expect(directive.__vcr).toBeUndefined();
    expect(directive.__viewContainer).toBeUndefined();
    expect(directive.__cdr).toBeUndefined();
    expect(() => directive.__render()).not.toThrow();
  });

  it('restores both re-exports and class providers after a temporary keep', () => {
    const retained = MockModule(ChildModule);
    ngMocks.globalKeep(ChildComponent);
    ngMocks.globalKeep(ChildDirective);
    TestBed.configureTestingModule({
      imports: [HostModule, retained],
    });
    const active = TestBed.createComponent(HostComponent);
    active.detectChanges();
    expect(ngMocks.formatText(active)).toBe('real child');
    expect(
      ngMocks
        .get(ngMocks.find(active, 'resolution-child'), ChildDirective)
        .read(),
    ).toBe('real directive');

    ngMocks.globalWipe(ChildComponent);
    ngMocks.globalWipe(ChildDirective);
    expect(MockModule(ChildModule)).not.toBe(retained);
    const parent = MockModule(ParentModule);
    expect(MockModule(ChildModule)).toBe(retained);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-child resolutionChild></resolution-child>',
    );
    const child = ngMocks.find(fixture, 'resolution-child');
    expect(isMockOf(child.componentInstance, ChildComponent)).toBe(
      true,
    );
    expect(
      isMockOf(ngMocks.get(child, ChildDirective), ChildDirective),
    ).toBe(true);
    expect(
      isMockOf(ngMocks.get(ChildComponent), ChildComponent),
    ).toBe(true);
    expect(
      isMockOf(ngMocks.get(ChildDirective), ChildDirective),
    ).toBe(true);
  });

  it('re-exports and provides the imported module class', () => {
    @NgModule({
      imports: [ChildModule],
      exports: [ChildModule],
      providers: [ChildModule],
    })
    class RelayModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(RelayModule)],
    });
    const fixture = MockRender(
      '<resolution-child></resolution-child>',
    );
    expect(isMockOf(ngMocks.get(ChildModule), ChildModule, 'm')).toBe(
      true,
    );
    expect(
      isMockOf(
        ngMocks.find(fixture, 'resolution-child').componentInstance,
        ChildComponent,
      ),
    ).toBe(true);
  });

  it('keeps the imported directive mock when MockBuilder also mocks the token', async () => {
    await MockBuilder().mock(ParentModule).mock(ChildDirective);
    const directive = ngMocks.get(ChildDirective);
    if (!isMockOf(directive, ChildDirective, 'd')) {
      throw new Error('Expected the imported directive mock');
    }
    expect(() => directive.__render()).not.toThrow();
  });

  it('uses the real injectable directive from an explicitly imported module', async () => {
    ngMocks.globalKeep(ChildDirective);
    const retained = MockModule(ChildModule);
    ngMocks.globalWipe(ChildDirective);

    @NgModule({
      imports: [retained],
      exports: [ChildDirective],
      providers: [ChildDirective],
    })
    class ExplicitModule {}

    await MockBuilder().mock(ExplicitModule).mock(ChildDirective);
    const fixture = MockRender('<div resolutionChild></div>');
    const element = ngMocks.find(fixture, '[resolutionChild]');
    expect(ngMocks.get(element, ChildDirective).read()).toBe(
      'real directive',
    );
    expect(ngMocks.get(ChildDirective).read()).toBe('real directive');
  });

  // A separately generated component must retain its own providers after the module is used.
  for (const cached of [false, true]) {
    it(`resolves imported view providers with a cached component: ${cached}`, () => {
      ngMocks.globalKeep(ChildDirective);
      const retained = MockModule(ChildModule);
      ngMocks.globalWipe(ChildDirective);

      @NgModule({
        imports: [retained],
        declarations: [ViewComponent],
        exports: [ViewComponent],
      })
      class ViewModule {}

      const existing = cached
        ? MockComponent(ViewComponent)
        : undefined;
      TestBed.configureTestingModule({
        imports: [MockModule(ViewModule)],
      });
      const fixture = MockRender(
        '<resolution-view></resolution-view>',
      );
      const view = ngMocks.find(fixture, 'resolution-view');
      expect(view.injector.get(ChildDirective).read()).toBe(
        'real directive',
      );
      expect(view.injector.get(ViewService).read()).toBeUndefined();
      if (existing) {
        TestBed.resetTestingModule();
        TestBed.configureTestingModule({ declarations: [existing] });
        const isolated = TestBed.createComponent(existing);
        expect(
          isolated.debugElement.injector.get(ChildDirective).read(),
        ).toBeUndefined();
      }
    });
  }

  it('restores a view provider after a module excluded it locally', () => {
    @NgModule({
      imports: [ChildModule],
      declarations: [ViewComponent],
      exports: [ViewComponent],
    })
    class LocalExclusionModule {}

    ngMocks.guts(
      undefined,
      { ngModule: LocalExclusionModule },
      ChildDirective,
    );
    const isolated = MockComponent(ViewComponent);
    TestBed.configureTestingModule({ declarations: [isolated] });
    const view = TestBed.createComponent(isolated).debugElement;

    expect(view.injector.get(ChildDirective).read()).toBeUndefined();
    expect(view.injector.get(ViewService).read()).toBeUndefined();
  });

  it('honors an earlier imported view provider after caching an isolated mock', () => {
    ngMocks.globalKeep(ChildDirective);
    const retained = MockModule(ChildModule);
    ngMocks.globalWipe(ChildDirective);
    MockComponent(ViewComponent);

    TestBed.configureTestingModule(
      ngMocks.guts(undefined, [
        { ngModule: retained },
        ViewComponent,
      ]),
    );
    const fixture = MockRender('<resolution-view></resolution-view>');
    const view = ngMocks.find(fixture, 'resolution-view');
    expect(view.injector.get(ChildDirective).read()).toBe(
      'real directive',
    );
  });

  it('isolates module providers resolved by an earlier import in guts', () => {
    @NgModule({ providers: [ChildDirective] })
    class ProviderModule {}

    ngMocks.globalKeep(ChildDirective);
    const retained = MockModule(ChildModule);
    ngMocks.globalWipe(ChildDirective);

    ngMocks.guts(undefined, [
      { ngModule: retained },
      { ngModule: ProviderModule },
    ]);
    TestBed.configureTestingModule({
      imports: [MockModule(ProviderModule)],
    });
    expect(ngMocks.get(ChildDirective).read()).toBeUndefined();
  });

  it('isolates a view provider resolved by an earlier import in guts', () => {
    ngMocks.globalKeep(ChildDirective);
    const retained = MockModule(ChildModule);
    ngMocks.globalWipe(ChildDirective);

    ngMocks.guts(undefined, [{ ngModule: retained }, ViewComponent]);
    const isolated = MockComponent(ViewComponent);
    TestBed.configureTestingModule({ declarations: [isolated] });
    const view = TestBed.createComponent(isolated).debugElement;
    expect(view.injector.get(ChildDirective).read()).toBeUndefined();
  });

  it('keeps an imported provider scoped to the module that selected it', () => {
    ngMocks.globalKeep(ChildDirective);
    const retained = MockModule(ChildModule);
    ngMocks.globalWipe(ChildDirective);

    @NgModule({
      imports: [retained],
      declarations: [ViewComponent],
      exports: [ViewComponent],
    })
    class ScopedViewModule {}

    const module = MockModule(ScopedViewModule);
    TestBed.configureTestingModule({ imports: [module] });
    const fixture = MockRender('<resolution-view></resolution-view>');
    const view = ngMocks.find(fixture, 'resolution-view');
    expect(view.injector.get(ChildDirective).read()).toBe(
      'real directive',
    );
    TestBed.resetTestingModule();

    const isolated = MockComponent(ViewComponent);
    expect(MockComponent(ViewComponent)).toBe(isolated);
    TestBed.configureTestingModule({ declarations: [isolated] });
    const current = TestBed.createComponent(isolated).debugElement;
    expect(
      current.injector.get(ChildDirective).read(),
    ).toBeUndefined();
  });

  it('omits excluded view providers without losing later providers', () => {
    ngMocks.globalExclude(ChildDirective);
    const retained = MockModule(ChildModule);
    ngMocks.globalWipe(ChildDirective);

    @NgModule({
      imports: [retained],
      declarations: [ViewComponent],
      exports: [ViewComponent],
    })
    class ViewModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(ViewModule)],
    });
    const fixture = MockRender('<resolution-view></resolution-view>');
    const view = ngMocks.find(fixture, 'resolution-view');
    expect(view.injector.get(ChildDirective, null)).toBeNull();
    expect(view.injector.get(ViewService).read()).toBeUndefined();
  });

  for (const mode of ['MockModule', 'MockBuilder']) {
    it(`uses the imported declaration in ModuleWithProviders with ${mode}`, async () => {
      ngMocks.globalKeep(ChildDirective);
      const retained = MockModule(ChildModule);
      ngMocks.globalWipe(ChildDirective);

      @NgModule({ imports: [retained], exports: [ChildDirective] })
      class ExplicitModule {}

      const wrapper = {
        ngModule: ExplicitModule,
        providers: [ChildDirective],
      };
      if (mode === 'MockBuilder') {
        await MockBuilder().mock(wrapper);
      } else {
        TestBed.configureTestingModule({
          imports: [MockModule(wrapper)],
        });
      }
      expect(ngMocks.get(ChildDirective).read()).toBe(
        'real directive',
      );
    });
  }

  it('resolves a view provider declared after its host', () => {
    @NgModule({
      declarations: [LocalView, LocalDirective],
      exports: [LocalView],
    })
    class HostFirstModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(HostFirstModule)],
    });
    const fixture = MockRender('<local-view></local-view>');
    const directive = ngMocks
      .find(fixture, 'local-view')
      .injector.get(LocalDirective);
    if (!isMockOf(directive, LocalDirective, 'd')) {
      throw new Error('Expected the local directive mock');
    }
    expect(typeof directive.__render).toBe('function');
  });

  it('resolves a view provider declared before its host', () => {
    @NgModule({
      declarations: [LocalDirective, LocalView],
      exports: [LocalView],
    })
    class DirectiveFirstModule {}

    TestBed.configureTestingModule({
      imports: [MockModule(DirectiveFirstModule)],
    });
    const fixture = MockRender('<local-view></local-view>');
    const directive = ngMocks
      .find(fixture, 'local-view')
      .injector.get(LocalDirective);
    if (!isMockOf(directive, LocalDirective, 'd')) {
      throw new Error('Expected the local directive mock');
    }
    expect(typeof directive.__render).toBe('function');
  });

  describe('view providers after a sibling exclusion', () => {
    let viewModule: Type<object>;
    let outerModule: Type<object>;

    beforeEach(() => {
      // The siblings import different versions of the same child module.
      ngMocks.globalExclude(ChildDirective);
      const excluded = MockModule(ChildModule);
      ngMocks.globalKeep(ChildDirective);
      const retained = MockModule(ChildModule);
      ngMocks.globalWipe(ChildDirective);

      @NgModule({
        imports: [retained],
        declarations: [ViewComponent],
        exports: [ViewComponent],
      })
      class ViewModule {}

      @NgModule({
        imports: [excluded, ViewModule],
        exports: [ViewModule],
      })
      class OuterModule {}

      viewModule = ViewModule;
      outerModule = OuterModule;
    });

    it('uses the directive kept by the view module on the first build', () => {
      TestBed.configureTestingModule({
        imports: [MockModule(outerModule)],
      });
      const fixture = MockRender(
        '<resolution-view></resolution-view>',
      );
      const view = ngMocks.find(fixture, 'resolution-view');
      expect(view.injector.get(ChildDirective).read()).toBe(
        'real directive',
      );
      expect(view.injector.get(ViewService).read()).toBeUndefined();
    });

    it('preserves the kept directive when the view module is cached', () => {
      MockModule(viewModule);
      TestBed.configureTestingModule({
        imports: [MockModule(outerModule)],
      });

      const fixture = MockRender(
        '<resolution-view></resolution-view>',
      );
      const view = ngMocks.find(fixture, 'resolution-view');
      expect(view.injector.get(ChildDirective).read()).toBe(
        'real directive',
      );
      expect(view.injector.get(ViewService).read()).toBeUndefined();
    });
  });

  for (const recipe of [
    { provide: ChildDirective, useValue: { read: () => 'custom' } },
    { provide: ChildDirective, useClass: ChildDirective, deps: [] },
    { provide: ChildDirective, useClass: ChildDirective },
  ]) {
    const kind =
      'useValue' in recipe
        ? 'value'
        : 'deps' in recipe
          ? 'class'
          : 'class without deps';
    it(`mocks an explicit ${kind} provider independently of the imported class`, async () => {
      ngMocks.globalKeep(ChildDirective);
      const retained = MockModule(ChildModule);
      ngMocks.globalWipe(ChildDirective);

      @NgModule({
        imports: [retained],
        providers: [recipe],
      })
      class RecipeModule {}

      await MockBuilder().mock(RecipeModule).mock(ChildDirective);
      expect(ngMocks.get(ChildDirective).read()).toBeUndefined();
    });
  }

  it('preserves a supplied provider value for an injectable declaration', async () => {
    const override = { read: () => 'custom' };
    await MockBuilder()
      .mock(ParentModule)
      .mock(ChildDirective, override, { precise: true });
    expect(ngMocks.get(ChildDirective)).toBe(override);
  });
});
