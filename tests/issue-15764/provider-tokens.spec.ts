import {
  Component,
  Directive,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockComponent,
  MockDirective,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:forwarded provider tokens', () => {
  it('updates the token of a cached component self alias', () => {
    const first = new InjectionToken<object>('first');
    const second = new InjectionToken<object>('second');
    let current = first;
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return current;
    });
    @Component({
      selector: 'resolution-token',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        { provide: token, useExisting: forwardRef(() => TokenView) },
      ],
    })
    class TokenView {}
    @NgModule({
      declarations: [TokenView],
      exports: [TokenView],
    })
    class TokenModule {}

    const cached = MockComponent(TokenView);
    expect(reads).toBe(1);
    current = second;
    const parent = MockModule(TokenModule);
    // The cache comparison and the new provider share the current token.
    expect(reads).toBe(2);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-token></resolution-token>',
    );
    const view = ngMocks.find(fixture, 'resolution-token');
    expect(ngMocks.get(view, second)).toBe(view.componentInstance);
    expect(ngMocks.get(view, first, undefined)).toBeUndefined();

    // The earlier class still owns its original alias.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ declarations: [cached] });
    const isolated = TestBed.createComponent(cached).debugElement;
    expect(ngMocks.get(isolated, first)).toBe(
      isolated.componentInstance,
    );
    expect(ngMocks.get(isolated, second, undefined)).toBeUndefined();
  });

  it('reuses the cached class for a stable forwarded view token', () => {
    const alias = new InjectionToken<object[]>('alias');
    @Component({
      selector: 'resolution-stable-token',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        {
          provide: forwardRef(() => alias),
          useExisting: forwardRef(() => StableView),
          multi: true,
        },
      ],
    })
    class StableView {}
    @NgModule({
      declarations: [StableView],
      exports: [StableView],
    })
    class StableTokenModule {}

    const cached = MockComponent(StableView);
    TestBed.configureTestingModule({
      imports: [MockModule(StableTokenModule)],
    });
    const fixture = MockRender(
      '<resolution-stable-token></resolution-stable-token>',
    );
    const view = ngMocks.find(fixture, 'resolution-stable-token');
    expect(view.injector.get(cached)).toBe(view.componentInstance);
    const instances = ngMocks.get(view, alias);
    expect(instances.length).toBe(1);
    expect(instances[0]).toBe(view.componentInstance);
  });

  it('leaves a replaced self alias reference idle', () => {
    @Injectable()
    class LocalService {}
    const alias = new InjectionToken<object>('alias');
    let reads = 0;
    const recipe = {
      provide: alias,
      useExisting: forwardRef(() => {
        reads += 1;
        return AliasView;
      }),
    };
    @Component({
      selector: 'resolution-replaced-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [LocalService, recipe],
    })
    class AliasView {}
    @NgModule({
      declarations: [AliasView],
      exports: [AliasView],
    })
    class ReplacedAliasModule {}

    MockComponent(AliasView);
    expect(reads).toBe(1);
    // The recipe now supplies a different target without a forward reference.
    recipe.useExisting = LocalService;
    const parent = MockModule(ReplacedAliasModule);
    expect(reads).toBe(1);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-replaced-alias></resolution-replaced-alias>',
    );
    const view = ngMocks.find(fixture, 'resolution-replaced-alias');
    expect(ngMocks.get(view, alias)).toBe(
      ngMocks.get(view, LocalService),
    );
  });

  it('uses the current multi flag when a self alias becomes a single provider', () => {
    const alias = new InjectionToken<object>('alias');
    const recipe = {
      provide: alias,
      useExisting: forwardRef(() => MultiView),
      multi: true,
    };
    @Component({
      selector: 'resolution-multi-view',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [recipe],
    })
    class MultiView {}
    @NgModule({
      declarations: [MultiView],
      exports: [MultiView],
    })
    class MultiModule {}

    MockComponent(MultiView);
    recipe.multi = false;
    TestBed.configureTestingModule({
      imports: [MockModule(MultiModule)],
    });
    const fixture = MockRender(
      '<resolution-multi-view></resolution-multi-view>',
    );
    const view = ngMocks.find(fixture, 'resolution-multi-view');
    expect(ngMocks.get(view, alias)).toBe(view.componentInstance);
  });

  it('updates the class selected for a cached view provider', () => {
    @Injectable()
    class FirstService {}
    @Injectable()
    class SecondService {}
    const token = new InjectionToken<object>('service');
    let current = FirstService;
    let reads = 0;
    const service = forwardRef(() => {
      reads += 1;
      return current;
    });
    @Component({
      selector: 'resolution-service-token',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [{ provide: token, useClass: service }],
    })
    class ServiceView {}
    @NgModule({
      declarations: [ServiceView],
      exports: [ServiceView],
    })
    class ServiceTokenModule {}

    MockComponent(ServiceView);
    expect(reads).toBe(1);
    current = SecondService;
    const parent = MockModule(ServiceTokenModule);
    expect(reads).toBe(2);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-service-token></resolution-service-token>',
    );
    const view = ngMocks.find(fixture, 'resolution-service-token');
    expect(isMockOf(ngMocks.get(view, token), SecondService)).toBe(
      true,
    );
  });

  it('reads an inherited token getter once per directive build', () => {
    const first = new InjectionToken<object>('first');
    const second = new InjectionToken<object>('second');
    let current = first;
    let reads = 0;
    const token = forwardRef(() => current);
    class Recipe {
      public useExisting = forwardRef(() => TokenDirective);

      public get provide(): typeof token {
        reads += 1;
        return token;
      }
    }

    @Directive({
      selector: '[resolutionToken]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [new Recipe()],
    })
    class TokenDirective {}
    @NgModule({
      declarations: [TokenDirective],
      exports: [TokenDirective],
    })
    class DirectiveTokenModule {}

    MockDirective(TokenDirective);
    expect(reads).toBe(1);
    current = second;
    const parent = MockModule(DirectiveTokenModule);
    expect(reads).toBe(2);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender('<div resolutionToken></div>');
    const node = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(node, second)).toBe(
      ngMocks.get(node, TokenDirective),
    );
    expect(ngMocks.get(node, first, undefined)).toBeUndefined();
  });
});
