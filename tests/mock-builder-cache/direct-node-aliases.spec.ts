import {
  Component,
  Directive,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockDirective,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

describe('direct mocks:cached module providers', () => {
  it('refreshes a module when its own provider changes token', () => {
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    const recipe = { provide: first, useValue: 'real' };
    @NgModule({ providers: [recipe] })
    class TokenModule {}

    const original = MockModule(TokenModule);
    expect(MockModule(TokenModule)).toBe(original);
    recipe.provide = second;
    const current = MockModule(TokenModule);
    expect(current).not.toBe(original);
    expect(MockModule(TokenModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(second)).toBe('');
    expect(() => ngMocks.get(first)).toThrow();

    // The earlier module still owns the provider it generated for the original token.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(first)).toBe('');
    expect(() => ngMocks.get(second)).toThrow();
  });

  it('refreshes a parent when an imported wrapper replaces its providers', () => {
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    @NgModule({})
    class WrappedModule {}
    const wrapper = {
      ngModule: WrappedModule,
      providers: [{ provide: first, useValue: 'first' }],
    };
    @NgModule({ imports: [wrapper] })
    class WrapperParentModule {}

    const original = MockModule(WrapperParentModule);
    expect(MockModule(WrapperParentModule)).toBe(original);
    // The old list stays intact even though the wrapper now supplies a different token.
    wrapper.providers = [{ provide: second, useValue: 'second' }];
    const current = MockModule(WrapperParentModule);
    expect(MockModule(WrapperParentModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(second)).toBe('');
    expect(() => ngMocks.get(first)).toThrow();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect(ngMocks.get(first)).toBe('');
    expect(() => ngMocks.get(second)).toThrow();
  });

  it('reads an imported wrapper once when it starts supplying providers', () => {
    const token = new InjectionToken<string>('value');
    const providers = [{ provide: token, useValue: 'real' }];
    let enabled = false;
    let reads = 0;
    @NgModule({})
    class OptionalProvidersModule {}
    const wrapper = {
      ngModule: OptionalProvidersModule,
      get providers() {
        reads += 1;
        return enabled ? providers : undefined;
      },
    };
    @NgModule({ imports: [wrapper] })
    class OptionalProvidersParentModule {}

    const original = MockModule(OptionalProvidersParentModule);
    expect(MockModule(OptionalProvidersParentModule)).toBe(original);
    enabled = true;
    reads = 0;
    const current = MockModule(OptionalProvidersParentModule);
    expect(reads).toBe(1);
    expect(MockModule(OptionalProvidersParentModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(token)).toBe('');
  });

  it('restores a multi alias when its target changes to a kept token', () => {
    const other = new InjectionToken<string>('other');
    const kept = new InjectionToken<string>('kept');
    const multi = new InjectionToken<string[]>('multi');
    let target = other;
    let reads = 0;
    @NgModule({
      providers: [
        { provide: other, useValue: 'other' },
        { provide: kept, useValue: 'kept' },
        {
          provide: multi,
          useExisting: forwardRef(() => {
            reads += 1;
            return target;
          }),
          multi: true,
        },
      ],
    })
    class MultiAliasModule {}

    ngMocks.globalKeep(kept);
    try {
      const original = MockModule(MultiAliasModule);
      target = kept;
      reads = 0;
      const current = MockModule(MultiAliasModule);
      expect(reads).toBe(1);
      expect(MockModule(MultiAliasModule)).toBe(current);

      TestBed.configureTestingModule({ imports: [current] });
      expect(ngMocks.get(multi)).toEqual(['kept']);

      // The original mock omitted the multi provider for the unkept token.
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({ imports: [original] });
      expect(() => ngMocks.get(multi)).toThrow();
    } finally {
      ngMocks.globalWipe(kept);
    }
  });

  it('refreshes a discarded empty alias when a forward reference selects the same token', () => {
    const multi = new InjectionToken<string[]>('multi');
    const recipe = { provide: multi, multi: true, useExisting: '' };
    @NgModule({ providers: [recipe] })
    class ForwardedEmptyAliasModule {}

    ngMocks.globalKeep('');
    try {
      const original = MockModule(ForwardedEmptyAliasModule);
      Object.assign(recipe, { useExisting: forwardRef(() => '') });
      const current = MockModule(ForwardedEmptyAliasModule);
      expect(current).not.toBe(original);
      TestBed.configureTestingModule({
        imports: [current],
        providers: [{ provide: '', useValue: 'kept' }],
      });
      expect(ngMocks.get(multi)).toEqual(['kept']);
    } finally {
      ngMocks.globalWipe('');
    }
  });

  it('restores a multi alias when an empty token becomes a kept token', () => {
    const kept = new InjectionToken<string>('kept');
    const multi = new InjectionToken<string[]>('multi');
    let target: string | InjectionToken<string> = '';
    let reads = 0;
    @NgModule({
      providers: [
        { provide: kept, useValue: 'kept' },
        {
          provide: multi,
          multi: true,
          get useExisting() {
            reads += 1;
            return target;
          },
        },
      ],
    })
    class EmptyAliasModule {}

    ngMocks.globalKeep(kept);
    try {
      const original = MockModule(EmptyAliasModule);
      expect(MockModule(EmptyAliasModule)).toBe(original);
      target = kept;
      reads = 0;
      const current = MockModule(EmptyAliasModule);
      expect(reads).toBe(1);
      expect(current).not.toBe(original);
      TestBed.configureTestingModule({ imports: [current] });
      expect(ngMocks.get(multi)).toEqual(['kept']);
    } finally {
      ngMocks.globalWipe(kept);
    }
  });

  it('refreshes a parent when a cached import changes its provider class', () => {
    class FirstService {
      public read(): string {
        return 'first';
      }
    }
    class SecondService {
      public read(): string {
        return 'second';
      }
    }
    const token = new InjectionToken<FirstService>('service');
    let target = FirstService;
    let reads = 0;
    @NgModule({
      providers: [
        {
          provide: token,
          useClass: forwardRef(() => {
            reads += 1;
            return target;
          }),
        },
      ],
    })
    class ServiceModule {}
    @NgModule({ imports: [ServiceModule] })
    class ParentModule {}

    MockModule(ServiceModule);
    const original = MockModule(ParentModule);
    target = SecondService;
    reads = 0;
    const current = MockModule(ParentModule);
    // The parent and its import must resolve the new class together.
    expect(reads).toBe(1);
    expect(current).not.toBe(original);
    expect(MockModule(ParentModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    const service = ngMocks.get(token);
    expect(service instanceof SecondService).toBe(true);
    expect(service.read()).toBeUndefined();
  });

  it('switches from a declared directive to a different provider class', () => {
    @Directive({
      selector: '[classProvider]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class ClassDirective {}
    class Replacement {
      public extra(): string {
        return 'real';
      }
    }
    let target = ClassDirective;
    @NgModule({
      declarations: [ClassDirective],
      providers: [
        {
          provide: ClassDirective,
          useClass: forwardRef(() => target),
        },
      ],
    })
    class ClassModule {}

    const original = MockModule(ClassModule);
    target = Replacement;
    const current = MockModule(ClassModule);
    TestBed.configureTestingModule({ imports: [current] });
    // A standalone service mock includes the replacement's extra methods.
    expect('extra' in ngMocks.get(ClassDirective)).toBe(true);
    expect(MockModule(ClassModule)).toBe(current);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect('extra' in ngMocks.get(ClassDirective)).toBe(false);
  });

  it('stops sharing a directive mock when its provider gains explicit dependencies', () => {
    @Directive({
      selector: '[depsProvider]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class DepsDirective {
      public read(): string {
        return 'real';
      }
    }
    const recipe = {
      provide: DepsDirective,
      useClass: DepsDirective,
    };
    @NgModule({ declarations: [DepsDirective], providers: [recipe] })
    class DepsModule {}

    const original = MockModule(DepsModule);
    Object.assign(recipe, { deps: [] });
    const current = MockModule(DepsModule);
    TestBed.configureTestingModule({ imports: [current] });
    const service = ngMocks.get(DepsDirective);
    expect(service.read()).toBeUndefined();
    // An independent provider mock has no directive rendering API.
    expect('__render' in service).toBe(false);
    expect(MockModule(DepsModule)).toBe(current);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [original] });
    expect('__render' in ngMocks.get(DepsDirective)).toBe(true);
  });
});

describe('direct mocks:cached node aliases', () => {
  it('updates a cached module after a directive alias changes its token', () => {
    const first = new InjectionToken<object>('first');
    const second = new InjectionToken<object>('second');
    const recipe = {
      provide: first,
      useExisting: forwardRef(() => ModuleDirective),
    };
    @Directive({
      selector: '[moduleNodeAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [recipe],
    })
    class ModuleDirective {}
    @NgModule({
      declarations: [ModuleDirective],
      exports: [ModuleDirective],
    })
    class AliasModule {}

    const original = MockModule(AliasModule);
    expect(MockModule(AliasModule)).toBe(original);
    recipe.provide = second;
    const current = MockModule(AliasModule);
    expect(current).not.toBe(original);
    expect(MockModule(AliasModule)).toBe(current);

    TestBed.configureTestingModule({ imports: [current] });
    const fixture = MockRender('<div moduleNodeAlias></div>');
    const point = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(point, second)).toBe(
      ngMocks.get(point, ModuleDirective),
    );
    expect(ngMocks.get(point, first, undefined)).toBeUndefined();
  });

  it('refreshes a forwarded view token before reusing a component mock', () => {
    const first = new InjectionToken<object>('first');
    const second = new InjectionToken<object>('second');
    let token = first;
    let reads = 0;
    @Component({
      selector: 'direct-view-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        {
          provide: forwardRef(() => {
            reads += 1;
            return token;
          }),
          useExisting: forwardRef(() => AliasView),
        },
      ],
    })
    class AliasView {}

    const original = MockComponent(AliasView);
    expect(reads).toBe(1);
    token = second;
    const current = MockComponent(AliasView);
    // The cache comparison and the new mock must select the same token.
    expect(reads).toBe(2);
    expect(current).not.toBe(original);
    expect(MockComponent(AliasView)).toBe(current);

    TestBed.configureTestingModule({ declarations: [current] });
    const point = TestBed.createComponent(current).debugElement;
    expect(ngMocks.get(point, second)).toBe(point.componentInstance);
    expect(ngMocks.get(point, first, undefined)).toBeUndefined();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ declarations: [original] });
    const previous = TestBed.createComponent(original).debugElement;
    expect(ngMocks.get(previous, first)).toBe(
      previous.componentInstance,
    );
    expect(ngMocks.get(previous, second, undefined)).toBeUndefined();
  });

  it('refreshes a directive self alias after its multi flag changes', () => {
    const alias = new InjectionToken<object>('alias');
    const recipe = {
      provide: alias,
      useExisting: forwardRef(() => AliasDirective),
      multi: true,
    };
    @Directive({
      selector: '[directNodeAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [recipe],
    })
    class AliasDirective {}

    const original = MockDirective(AliasDirective);
    expect(MockDirective(AliasDirective)).toBe(original);
    recipe.multi = false;
    const current = MockDirective(AliasDirective);
    expect(current).not.toBe(original);
    expect(MockDirective(AliasDirective)).toBe(current);

    TestBed.configureTestingModule({ declarations: [current] });
    const fixture = MockRender('<div directNodeAlias></div>');
    const point = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(point, alias)).toBe(
      ngMocks.get(point, AliasDirective),
    );
  });
});
