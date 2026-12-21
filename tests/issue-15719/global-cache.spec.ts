import {
  Component,
  Injectable,
  InjectionToken,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class State {}

@Injectable()
class Alias {}

@NgModule({ providers: [{ provide: Alias, useExisting: State }] })
class AliasModule {}

@Component({
  selector: 'issue-15719-cache-source',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'source',
})
class Source {}

@Component({
  selector: 'issue-15719-cache-source',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'first',
})
class First {
  public firstGlobalCache() {}
}

@Component({
  selector: 'issue-15719-cache-source',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'second',
})
class Second {
  public secondGlobalCache() {}
}

@NgModule({ declarations: [Source], exports: [Source] })
class SourceModule {}

const TOKEN = new InjectionToken<string>('route token');

// View Engine recreates object literals when it compiles providers.
class Route {
  public readonly component = Source;
  public readonly token = TOKEN;
}

const ROUTE = new InjectionToken<Route>('route');
const route = new Route();

// The only reference to Source is in the provider value.
@NgModule({ providers: [{ provide: ROUTE, useValue: route }] })
class RoutesModule {}

const ORDER = new InjectionToken<string>('import order');

@NgModule({ providers: [{ provide: ORDER, useValue: 'first' }] })
class FirstModule {}

@NgModule({ providers: [{ provide: ORDER, useValue: 'second' }] })
class SecondModule {}

/**
 * A global policy can affect a dependency even when it appears only in a provider value.
 * Check that only policies that affect the built module invalidate the cached result.
 * @see https://github.com/help-me-mom/ng-mocks/pull/15809
 */
describe('issue-15719:cached module inputs', () => {
  afterEach(() => {
    ngMocks.globalWipe(Source);
    ngMocks.globalWipe(State);
    ngMocks.globalWipe(TOKEN);
  });

  it('replaces a nested declaration without changing the original value', async () => {
    ngMocks.globalReplace(Source, Second);
    await MockBuilder(RoutesModule);

    expect(ngMocks.get(ROUTE).component).toBe(Second);
    expect(route.component).toBe(Source);
  });

  it('updates a nested replacement when the same builder runs again', async () => {
    const builder = MockBuilder(RoutesModule);
    ngMocks.globalReplace(Source, First);
    builder.build();

    ngMocks.globalReplace(Source, Second);
    await builder;

    expect(ngMocks.get(ROUTE).component).not.toBe(First);
    expect(ngMocks.get(ROUTE).component).toBe(Second);
    expect(route.component).toBe(Source);
  });

  it('uses the provider from the last imported module', async () => {
    await MockBuilder([SecondModule, FirstModule]);
    expect(ngMocks.get(ORDER)).toBe('first');
  });

  it('updates the provider when a later build reverses the import order', async () => {
    MockBuilder([FirstModule, SecondModule]).build();
    await MockBuilder([SecondModule, FirstModule]);

    expect(ngMocks.get(ORDER)).toBe('first');
  });

  it('keeps an alias to an explicit provider', async () => {
    const supplied = new State();
    ngMocks.globalKeep(State);
    await MockBuilder(null, AliasModule).provide({
      provide: State,
      useValue: supplied,
    });

    expect(ngMocks.get(Alias)).toBe(supplied);
  });

  it('restores an alias when its target is kept after a build', async () => {
    const supplied = new State();
    const builder = MockBuilder(null, AliasModule).provide({
      provide: State,
      useValue: supplied,
    });
    builder.build();

    ngMocks.globalKeep(State);
    await builder;

    expect(ngMocks.get(Alias)).toBe(supplied);
  });

  it('restores a nested token even when TestBed supplies the token', async () => {
    const builder = MockBuilder(RoutesModule).provide({
      provide: TOKEN,
      useValue: 'explicit',
    });
    ngMocks.globalExclude(TOKEN);
    builder.build();
    ngMocks.globalWipe(TOKEN);
    await builder;

    expect(ngMocks.get(ROUTE).token).toBe(TOKEN);
    expect(ngMocks.get(TOKEN)).toBe('explicit');
  });

  it('restores a provider reference when an exclusion is cleared', async () => {
    ngMocks.globalExclude(Source);
    MockBuilder(RoutesModule).build();
    ngMocks.globalWipe(Source);
    await MockBuilder(RoutesModule);

    expect(ngMocks.get(ROUTE)).toBe(route);
    expect(route.component).toBe(Source);
  });
});

describe('issue-15719:effective global policies', () => {
  ngMocks.throwOnConsole('warn');

  afterEach(() => {
    ngMocks.globalWipe(First);
    ngMocks.globalWipe(Source);
    ngMocks.globalWipe(State);
  });

  describe('unused declaration', () => {
    ngMocks.faster();

    it('retains the injector after changing an unused declaration', async () => {
      let compilations = 0;
      const builder = MockBuilder()
        .mock(SourceModule)
        .keep(State)
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      const original = ngMocks.get(State);
      TestBed.resetTestingModule();

      ngMocks.globalKeep(First);
      await builder;
      expect(ngMocks.get(State)).toBe(original);
      expect(compilations).toBe(1);
    });
  });

  describe('shadowed global mock', () => {
    ngMocks.faster();

    it('retains the injector when an explicit provider shadows the global mock', async () => {
      let compilations = 0;
      const supplied = new State();
      const builder = MockBuilder()
        .provide({ provide: State, useValue: supplied })
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      TestBed.resetTestingModule();

      ngMocks.globalMock(State);
      await builder;
      expect(ngMocks.get(State)).toBe(supplied);
      expect(compilations).toBe(1);
    });
  });

  describe('provider token only', () => {
    ngMocks.faster();

    it('retains the injector when a declaration is used only as an explicit provider token', async () => {
      let compilations = 0;
      const supplied = new First();
      const builder = MockBuilder(null, SourceModule)
        .provide({ provide: First, useValue: supplied })
        .beforeCompileComponents(() => {
          compilations += 1;
        });
      await builder;
      TestBed.resetTestingModule();
      ngMocks.globalKeep(First);
      await builder;
      expect(ngMocks.get(First)).toBe(supplied);
      expect(compilations).toBe(1);
    });
  });

  describe('replacement before compilation', () => {
    ngMocks.faster();

    it('applies the new replacement even when its class is also a provider token', async () => {
      const supplied = new Source();
      const builder = MockBuilder(null, SourceModule).provide({
        provide: Source,
        useValue: supplied,
      });
      ngMocks.globalReplace(Source, First);
      builder.build();
      ngMocks.globalReplace(Source, Second);
      await builder;

      expect(
        ngMocks.formatText(
          MockRender(
            '<issue-15719-cache-source></issue-15719-cache-source>',
          ),
        ),
      ).toBe('second');
      expect(ngMocks.get(Source)).toBe(supplied);

      const injector = ngMocks.get(Injector);
      TestBed.resetTestingModule();
      await builder;
      expect(ngMocks.get(Injector) === injector).toBe(true);
      expect(ngMocks.get(Source)).toBe(supplied);
    });
  });
});
