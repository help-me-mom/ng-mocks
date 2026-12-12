import { Component, Input } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: '.metadata-card',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ label }}',
})
class ClassComponent {
  @Input() public label = '';
}

@Component({
  selector: 'button:not(.disabled)',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ label }}',
})
class ButtonComponent {
  @Input() public label = '';
}

describe('mock-render-metadata:css-selector', () => {
  it('renders a component with a class selector', async () => {
    await MockBuilder(ClassComponent);
    const fixture = MockRender(ClassComponent, { label: 'card' });
    expect(
      fixture.point.componentInstance instanceof ClassComponent,
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('card');
  });

  it('renders a component with a negated selector', async () => {
    await MockBuilder(ButtonComponent);
    const fixture = MockRender(ButtonComponent, { label: 'button' });
    expect(
      fixture.point.componentInstance instanceof ButtonComponent,
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('button');
  });
});
