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
 * A builder can discover a child policy before it compiles the module.
 * Check that a second build respects the current child policy under either root policy.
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
