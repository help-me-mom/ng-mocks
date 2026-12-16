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
  MockComponent,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

// @see https://github.com/help-me-mom/ng-mocks/issues/15764
describe('issue-15764:cached provider lists', () => {
  it('keeps a self alias private after it moves to viewProviders', () => {
    const alias = new InjectionToken<object>('alias');
    const recipe = {
      provide: alias,
      useExisting: forwardRef(() => ScopeView),
    };
    const providers = [recipe];
    const viewProviders: typeof providers = [];
    @Component({
      selector: 'resolution-scope',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '<ng-content></ng-content>',
      providers,
      viewProviders,
    })
    class ScopeView {}
    @NgModule({
      declarations: [ScopeView],
      exports: [ScopeView],
    })
    class ScopeModule {}

    MockComponent(ScopeView);
    // The combined list stays the same, but projected content loses access.
    providers.pop();
    viewProviders.push(recipe);
    TestBed.configureTestingModule({
      imports: [MockModule(ScopeModule)],
    });
    const fixture = MockRender(
      '<resolution-scope><span></span></resolution-scope>',
    );
    const view = ngMocks.find(fixture, 'resolution-scope');
    const child = ngMocks.find(fixture, 'span');
    const missing = {};
    expect(ngMocks.get(view, alias)).toBe(view.componentInstance);
    expect(child.injector.get(alias, missing)).toBe(missing);
  });

  it('drops a removed provider without resolving its former alias', () => {
    const alias = new InjectionToken<object>('alias');
    let reads = 0;
    const providers = [
      {
        provide: alias,
        useExisting: forwardRef(() => {
          reads += 1;
          return ReducedView;
        }),
      },
    ];
    @Component({
      selector: 'resolution-reduced',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers,
    })
    class ReducedView {}
    @NgModule({
      declarations: [ReducedView],
      exports: [ReducedView],
    })
    class ReducedModule {}

    MockComponent(ReducedView);
    expect(reads).toBe(1);
    providers.pop();
    const parent = MockModule(ReducedModule);
    expect(reads).toBe(1);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-reduced></resolution-reduced>',
    );
    const view = ngMocks.find(fixture, 'resolution-reduced');
    expect(ngMocks.get(view, alias, undefined)).toBeUndefined();
  });

  it('leaves the old class reference idle when a single token becomes multi', () => {
    @Injectable()
    class LocalService {}
    const token = new InjectionToken<LocalService[]>('services');
    let reads = 0;
    const recipe = {
      provide: token,
      useClass: forwardRef(() => {
        reads += 1;
        return LocalService;
      }),
      multi: false,
    };
    @Component({
      selector: 'resolution-multi',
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
    expect(reads).toBe(1);
    recipe.multi = true;
    const parent = MockModule(MultiModule);
    expect(reads).toBe(1);

    TestBed.configureTestingModule({ imports: [parent] });
    const fixture = MockRender(
      '<resolution-multi></resolution-multi>',
    );
    const view = ngMocks.find(fixture, 'resolution-multi');
    expect(ngMocks.get(view, token, undefined)).toBeUndefined();
  });

  it('creates a class mock when a multi token becomes a single provider', () => {
    @Injectable()
    class LocalService {}
    const token = new InjectionToken<LocalService>('service');
    const recipe = {
      provide: token,
      useClass: LocalService,
      multi: true,
    };
    @Component({
      selector: 'resolution-single',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [recipe],
    })
    class SingleView {}
    @NgModule({
      declarations: [SingleView],
      exports: [SingleView],
    })
    class SingleModule {}

    MockComponent(SingleView);
    recipe.multi = false;
    TestBed.configureTestingModule({
      imports: [MockModule(SingleModule)],
    });
    const fixture = MockRender(
      '<resolution-single></resolution-single>',
    );
    const view = ngMocks.find(fixture, 'resolution-single');
    expect(isMockOf(ngMocks.get(view, token), LocalService)).toBe(
      true,
    );
  });
});
