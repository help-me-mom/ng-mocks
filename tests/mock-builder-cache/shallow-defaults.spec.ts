import { Component } from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'cache-child',
  standalone: true,
  template: 'child',
})
class ChildComponent {}

@Component({
  imports: [ChildComponent],
  standalone: true,
  template: '<cache-child></cache-child>',
})
class TargetComponent {
  public targetComponentShallowDefaults() {}
}

/**
 * An undefined shallow option must follow the current default.
 * Check the child after setting and clearing the default on a cached builder.
 */
describe('MockBuilder:cache shallow defaults', () => {
  afterEach(ngMocks.reset);

  afterEach(() => ngMocks.defaultConfig(TargetComponent));

  it('uses a new default when the forwarded shallow option is undefined', async () => {
    const builder = MockBuilder().keep(TargetComponent, {
      shallow: undefined,
    });
    builder.build();
    ngMocks.defaultConfig(TargetComponent, { shallow: true });
    await builder;
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('keeps imports real after clearing the inherited default', async () => {
    ngMocks.defaultConfig(TargetComponent, { shallow: true });
    const builder = MockBuilder().keep(TargetComponent, {
      shallow: undefined,
    });
    builder.build();
    ngMocks.defaultConfig(TargetComponent);
    await builder;
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('child');
  });

  it('reuses the build when the local option overrides the default', () => {
    const builder = MockBuilder().keep(TargetComponent, {
      shallow: false,
    });
    const first = builder.build();
    ngMocks.defaultConfig(TargetComponent, { shallow: true });
    expect(builder.build().providers![0]).toBe(first.providers![0]);
  });
});
