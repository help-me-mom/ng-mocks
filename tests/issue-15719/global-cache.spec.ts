import { Component, Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Injectable()
class State {}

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
class First {}

@Component({
  selector: 'issue-15719-cache-source',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'second',
})
class Second {}

@NgModule({ declarations: [Source], exports: [Source] })
class SourceModule {}

// @see https://github.com/help-me-mom/ng-mocks/pull/15809
describe('issue-15719:effective global policies', () => {
  ngMocks.faster();

  afterEach(() => {
    ngMocks.globalWipe(First);
    ngMocks.globalWipe(Source);
    ngMocks.globalWipe(State);
  });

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
  });
});
