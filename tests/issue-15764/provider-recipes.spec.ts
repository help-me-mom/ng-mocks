import {
  Component,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:cached provider recipes', () => {
  it('uses a self alias when a value provider changes in place', () => {
    const alias = new InjectionToken<object>('alias');
    const recipe = { provide: alias, useValue: {} };
    @Component({
      selector: 'resolution-value-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [recipe],
    })
    class AliasView {}
    @NgModule({
      declarations: [AliasView],
      exports: [AliasView],
    })
    class ValueAliasModule {}

    MockComponent(AliasView);
    // Both the recipe and its token keep their identity.
    Reflect.deleteProperty(recipe, 'useValue');
    Object.assign(recipe, {
      useExisting: forwardRef(() => AliasView),
    });
    TestBed.configureTestingModule({
      imports: [MockModule(ValueAliasModule)],
    });
    const fixture = MockRender(
      '<resolution-value-alias></resolution-value-alias>',
    );
    const view = ngMocks.find(fixture, 'resolution-value-alias');
    expect(ngMocks.get(view, alias)).toBe(view.componentInstance);
  });

  it('selects a class when a view provider stops using a factory', () => {
    @Injectable()
    class LocalService {}
    const token = new InjectionToken<LocalService>('service');
    const recipe = {
      provide: token,
      useFactory: () => new LocalService(),
    };
    @Component({
      selector: 'resolution-factory-class',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [recipe],
    })
    class ServiceView {}
    @NgModule({
      declarations: [ServiceView],
      exports: [ServiceView],
    })
    class FactoryClassModule {}

    const cached = MockComponent(ServiceView);
    Reflect.deleteProperty(recipe, 'useFactory');
    Object.assign(recipe, { useClass: LocalService });
    TestBed.configureTestingModule({
      imports: [MockModule(FactoryClassModule)],
    });
    const fixture = MockRender(
      '<resolution-factory-class></resolution-factory-class>',
    );
    const view = ngMocks.find(fixture, 'resolution-factory-class');
    expect(isMockOf(ngMocks.get(view, token), LocalService)).toBe(
      true,
    );

    // The earlier mock still supplies the empty result of a mocked factory.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ declarations: [cached] });
    const isolated = TestBed.createComponent(cached).debugElement;
    expect(ngMocks.get(isolated, token)).toEqual({});
  });

  it('keeps a value getter lazy across cache reuse and reads it once on injection', () => {
    const token = new InjectionToken<number>('number');
    let reads = 0;
    const recipe = {
      provide: token,
      get useValue() {
        reads += 1;
        return 42;
      },
    };
    @Component({
      selector: 'resolution-stable-value',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [recipe],
    })
    class ValueView {}
    @NgModule({
      declarations: [ValueView],
      exports: [ValueView],
    })
    class StableValueModule {}

    const cached = MockComponent(ValueView);
    expect(reads).toBe(0);
    const parent = MockModule(StableValueModule);
    expect(reads).toBe(0);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-stable-value></resolution-stable-value>',
    );
    const view = ngMocks.find(fixture, 'resolution-stable-value');
    expect(view.injector.get(cached)).toBe(view.componentInstance);
    expect(ngMocks.get(view, token)).toBe(0);
    expect(reads).toBe(1);
  });

  it('reads the token and class once when a cached class target changes', () => {
    @Injectable()
    class FirstService {}
    @Injectable()
    class SecondService {}
    const token = new InjectionToken<object>('service');
    let current = FirstService;
    let tokens = 0;
    let classes = 0;
    class Recipe {
      public get provide(): typeof token {
        tokens += 1;
        return token;
      }

      public get useClass(): typeof FirstService {
        classes += 1;
        return current;
      }
    }

    @Component({
      selector: 'resolution-class-getter',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [new Recipe()],
    })
    class GetterView {}
    @NgModule({
      declarations: [GetterView],
      exports: [GetterView],
    })
    class ClassGetterModule {}

    MockComponent(GetterView);
    expect(tokens).toBe(1);
    expect(classes).toBe(1);
    current = SecondService;
    const parent = MockModule(ClassGetterModule);
    expect(tokens).toBe(2);
    expect(classes).toBe(2);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-class-getter></resolution-class-getter>',
    );
    const view = ngMocks.find(fixture, 'resolution-class-getter');
    expect(isMockOf(ngMocks.get(view, token), SecondService)).toBe(
      true,
    );
  });

  it('reads a service alias once per build before Angular resolves it', () => {
    @Injectable()
    class LocalService {}
    const alias = new InjectionToken<LocalService>('alias');
    let reads = 0;
    @Component({
      selector: 'resolution-service-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        LocalService,
        {
          provide: alias,
          get useExisting() {
            reads += 1;
            return LocalService;
          },
        },
      ],
    })
    class ServiceAliasView {}
    @NgModule({
      declarations: [ServiceAliasView],
      exports: [ServiceAliasView],
    })
    class ServiceAliasModule {}

    const cached = MockComponent(ServiceAliasView);
    expect(reads).toBe(1);
    const parent = MockModule(ServiceAliasModule);
    expect(reads).toBe(2);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-service-alias></resolution-service-alias>',
    );
    const view = ngMocks.find(fixture, 'resolution-service-alias');
    expect(view.injector.get(cached)).toBe(view.componentInstance);
    expect(ngMocks.get(view, alias)).toBe(
      ngMocks.get(view, LocalService),
    );
  });

  it('keeps a class alias to a forwarded empty string token', () => {
    @Injectable()
    class AliasService {}
    let reads = 0;
    const target = forwardRef(() => {
      reads += 1;
      return '';
    });
    @Component({
      selector: 'resolution-empty-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: AliasService, useExisting: target }],
    })
    class EmptyAliasView {}

    const supplied = new AliasService();
    const metadata = MockBuilder()
      .mock(EmptyAliasView)
      .keep('')
      .provide({ provide: '', useValue: supplied })
      .build();
    // Angular resolves the reference again when it installs the alias.
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const point = MockRender(EmptyAliasView).point;
    expect(ngMocks.get('')).toBe(supplied);
    expect(ngMocks.get(point, AliasService)).toBe(supplied);
  });

  it('keeps a class alias to a direct string token', () => {
    @Injectable()
    class AliasService {}
    @Component({
      selector: 'resolution-string-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: AliasService, useExisting: 'service' }],
    })
    class StringAliasView {}

    const supplied = new AliasService();
    const metadata = MockBuilder()
      .mock(StringAliasView)
      .keep('service')
      .provide({ provide: 'service', useValue: supplied })
      .build();

    TestBed.configureTestingModule(metadata);
    const point = MockRender(StringAliasView).point;
    expect(ngMocks.get('service')).toBe(supplied);
    expect(ngMocks.get(point, AliasService)).toBe(supplied);
  });

  it('reads a module value once when its mocked token is requested', () => {
    const token = new InjectionToken<number>('number');
    let reads = 0;
    @NgModule({
      providers: [
        {
          provide: token,
          get useValue() {
            reads += 1;
            return 42;
          },
        },
      ],
    })
    class ValueGetterModule {}

    const parent = MockModule(ValueGetterModule);
    expect(reads).toBe(0);
    TestBed.configureTestingModule({ imports: [parent] });
    expect(ngMocks.get(token)).toBe(0);
    expect(reads).toBe(1);
  });
});
