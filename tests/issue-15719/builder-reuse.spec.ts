import { Component, NgModule } from '@angular/core';

import {
  isMockOf,
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'issue-15719-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'child',
})
class ChildComponent {}

@NgModule({
  declarations: [ChildComponent],
  exports: [ChildComponent],
})
class TargetModule {}

/**
 * Nested builders and transformed promises must not replace the original compilation result.
 * Check that each builder reuses only its own unchanged setup.
 * @see https://github.com/help-me-mom/ng-mocks/pull/15808
 */
describe('issue-15719:builder reuse', () => {
  afterEach(() => {
    ngMocks.globalWipe(ChildComponent);
    ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS);
  });

  it('can rebuild after discovering a globally kept child under a global root mock', async () => {
    ngMocks.globalMock(NG_MOCKS_ROOT_PROVIDERS);
    ngMocks.globalKeep(ChildComponent);
    const builder = MockBuilder(null, TargetModule);
    builder.build();
    await builder;

    const fixture = MockRender(ChildComponent);
    expect(
      isMockOf(fixture.point.componentInstance, ChildComponent),
    ).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('child');
  });

  it('uses the new child policy when a global root keep remains active', async () => {
    ngMocks.globalKeep(NG_MOCKS_ROOT_PROVIDERS);
    ngMocks.globalMock(ChildComponent);
    const builder = MockBuilder(null, TargetModule);
    builder.build();
    ngMocks.globalKeep(ChildComponent);
    await builder;

    expect(ngMocks.formatText(MockRender(ChildComponent))).toBe(
      'child',
    );
  });
});

describe('issue-15719:builder reuse with ngMocks.faster', () => {
  ngMocks.throwOnConsole('warn');

  afterEach(() => ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS));

  describe('nested build ownership', () => {
    ngMocks.faster();

    it('does not give a nested build the outer compilation result', async () => {
      let compilations = 0;
      const nested = MockBuilder().beforeCompileComponents(() => {
        compilations += 1;
      });
      await MockBuilder().beforeCompileComponents(() => {
        nested.build();
      });
      await nested;
      expect(compilations).toBe(1);
    });
  });

  describe('mapped compilation result', () => {
    ngMocks.faster();

    it('keeps the original build result for the next caller', async () => {
      const builder = MockBuilder(null, TargetModule);
      let original: object | undefined;
      const first = await builder.then(value => {
        original = value;
        return 'mapped';
      });
      expect(first).toBe('mapped');

      const result = await builder;
      expect(result === original).toBe(true);
      expect(typeof result).toBe('object');
      expect(result.testBed).toBeDefined();
    });
  });

  describe('unchanged effective policies', () => {
    ngMocks.faster();

    it('compiles a previously built module once when its effective policies stay the same', async () => {
      ngMocks.globalMock(NG_MOCKS_ROOT_PROVIDERS);
      let compilations = 0;
      const builder = MockBuilder(
        null,
        TargetModule,
      ).beforeCompileComponents(() => {
        compilations += 1;
      });
      builder.build();
      await builder;

      class Unused {}
      ngMocks.defaultConfig(Unused, { export: true });
      ngMocks.globalWipe(Unused);
      ngMocks.globalMock(NG_MOCKS_ROOT_PROVIDERS);
      await builder;
      expect(compilations).toBe(1);
      expect(
        isMockOf(
          MockRender(ChildComponent).point.componentInstance,
          ChildComponent,
        ),
      ).toBe(true);
    });
  });
});
