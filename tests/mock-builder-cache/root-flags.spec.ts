import { Component } from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'flag-child',
  standalone: true,
  template: 'child',
})
class ChildComponent {}

@Component({
  selector: 'flag-parent',
  imports: [ChildComponent],
  standalone: true,
  template: '<flag-child></flag-child>',
})
class TargetComponent {}

/**
 * Setting rootDependencies could clear the default shallow mode of a standalone target.
 * Check the child instance and rendered text with the default and with shallow set to false.
 */
describe('MockBuilder:standalone root flags', () => {
  afterEach(ngMocks.reset);

  it('keeps shallow rendering when selecting the root dependency policy', async () => {
    await MockBuilder(TargetComponent).keep(TargetComponent, {
      rootDependencies: 'keep',
    });
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('honors an explicit shallow override when changing the root dependency policy', async () => {
    await MockBuilder(TargetComponent).keep(TargetComponent, {
      rootDependencies: 'keep',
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
});
