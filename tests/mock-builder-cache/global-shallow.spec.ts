import { Component, NgModule } from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'default-child',
  standalone: true,
  template: 'child',
})
class ChildComponent {}

@Component({
  selector: 'default-parent',
  imports: [ChildComponent],
  standalone: true,
  template: '<default-child></default-child>',
})
class TargetComponent {}

@NgModule({ imports: [TargetComponent], exports: [TargetComponent] })
class FeatureModule {}

/**
 * A kept standalone component could retain real imports after the shallow default changed.
 * Check the rendered child for local and global keeps before and after clearing the default.
 * An explicit deep keep or a kept child must take precedence.
 */
describe('MockBuilder:global shallow defaults', () => {
  afterEach(() => {
    ngMocks.globalWipe(TargetComponent);
    ngMocks.defaultConfig(TargetComponent);
    ngMocks.reset();
  });

  it('mocks the imports of a locally kept standalone component', async () => {
    ngMocks.defaultConfig(TargetComponent, { shallow: true });
    await MockBuilder(FeatureModule).keep(TargetComponent);
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(fixture.point.componentInstance, TargetComponent),
    ).toBe(false);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('mocks the imports of a globally kept standalone component', async () => {
    ngMocks.globalKeep(TargetComponent);
    ngMocks.defaultConfig(TargetComponent, { shallow: true });
    await MockBuilder(FeatureModule);
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(fixture.point.componentInstance, TargetComponent),
    ).toBe(false);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('applies a new shallow default to an already built global keep', async () => {
    ngMocks.globalKeep(TargetComponent);
    const builder = MockBuilder(FeatureModule);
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

  it('uses a local deep keep over the global shallow default', async () => {
    ngMocks.globalKeep(TargetComponent);
    ngMocks.defaultConfig(TargetComponent, { shallow: true });
    await MockBuilder(FeatureModule).keep(TargetComponent, {
      shallow: false,
    });
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('child');
  });

  it('keeps the imports after the shallow default is cleared', async () => {
    ngMocks.globalKeep(TargetComponent);
    ngMocks.defaultConfig(TargetComponent, { shallow: true });
    const builder = MockBuilder(FeatureModule);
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

  it('keeps an explicitly selected child under a shallow parent', async () => {
    ngMocks.globalKeep(TargetComponent);
    ngMocks.defaultConfig(TargetComponent, { shallow: true });
    await MockBuilder(FeatureModule).keep(ChildComponent);
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('child');
  });
});
