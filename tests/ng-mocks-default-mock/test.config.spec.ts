import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[showDefault]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {
  public label = 'real';
}

const template = '<span *showDefault>visible</span>';

describe('ng-mocks-default-mock:config', () => {
  afterEach(() => ngMocks.globalWipe(TargetDirective));

  it('applies the callback and renders the structural directive', async () => {
    ngMocks.defaultMock(TargetDirective, () => ({ label: 'mock' }), {
      render: true,
    });
    await MockBuilder().mock(TargetDirective);

    const fixture = MockRender(template);
    expect(ngMocks.findInstance(TargetDirective).label).toBe('mock');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('keeps the render option when the callback is removed', async () => {
    ngMocks.defaultMock(TargetDirective, () => ({ label: 'mock' }), {
      render: true,
    });
    ngMocks.defaultMock(TargetDirective);
    await MockBuilder().mock(TargetDirective);

    const fixture = MockRender(template);
    expect(
      ngMocks.findInstance(TargetDirective).label,
    ).toBeUndefined();
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('keeps the callback when the render option is removed', async () => {
    ngMocks.defaultMock(TargetDirective, () => ({ label: 'mock' }), {
      render: true,
    });
    ngMocks.defaultConfig(TargetDirective);
    await MockBuilder().mock(TargetDirective);

    const fixture = MockRender(template);
    expect(ngMocks.findInstance(TargetDirective).label).toBe('mock');
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('preserves a separately registered default when adding a callback', async () => {
    ngMocks.defaultConfig(TargetDirective, { render: true });
    ngMocks.defaultMock(TargetDirective, () => ({ label: 'mock' }));
    await MockBuilder().mock(TargetDirective);

    const fixture = MockRender(template);
    expect(ngMocks.findInstance(TargetDirective).label).toBe('mock');
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });
});
