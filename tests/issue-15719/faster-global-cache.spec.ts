import {
  Component,
  Injectable,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class State {}

@Component({
  selector: 'issue-15719-cache-source',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'source',
})
class Source {
  public sourceFasterGlobalCache() {}
}

@Component({
  selector: 'issue-15719-cache-source',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'first',
})
class First {
  public firstFasterGlobalCache() {}
}

@Component({
  selector: 'issue-15719-cache-source',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'second',
})
class Second {
  public secondFasterGlobalCache() {}
}

@NgModule({ declarations: [Source], exports: [Source] })
class SourceModule {}

/**
 * An explicit provider can mask a global mock while a replacement still affects the view.
 * Check that only policies that affect the built module invalidate the cached result.
 * @see https://github.com/help-me-mom/ng-mocks/pull/15809
 */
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
