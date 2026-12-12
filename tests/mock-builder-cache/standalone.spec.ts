import { Component, forwardRef } from '@angular/core';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'cache-child',
  standalone: true,
  template: 'child',
})
class ChildComponent {}

@Component({
  imports: [ChildComponent],
  selector: 'cache-target',
  standalone: true,
  template: '<cache-child></cache-child>',
})
class TargetComponent {}

describe('MockBuilder:cache shallow imports', () => {
  afterEach(ngMocks.reset);

  afterEach(() => ngMocks.defaultConfig(TargetComponent));

  it('mocks imports after reusing changed shallow options', async () => {
    const options = { shallow: false };
    MockBuilder().keep(TargetComponent, options).build();
    options.shallow = true;
    await MockBuilder().keep(TargetComponent, options);
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('uses the default shallow option on a fresh build', async () => {
    ngMocks.defaultConfig(
      forwardRef(() => TargetComponent),
      { shallow: true },
    );
    await MockBuilder().keep(TargetComponent);
    const fixture = MockRender(TargetComponent);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('');
  });

  it('mocks imports when shallow changes to true', async () => {
    MockBuilder().keep(TargetComponent, { shallow: false }).build();
    await MockBuilder().keep(TargetComponent, { shallow: true });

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

  it('keeps imports real when shallow changes to false', async () => {
    MockBuilder().keep(TargetComponent, { shallow: true }).build();
    await MockBuilder().keep(TargetComponent, { shallow: false });

    const fixture = MockRender(TargetComponent);

    expect(
      isMockOf(fixture.point.componentInstance, TargetComponent),
    ).toBe(false);
    expect(
      isMockOf(
        ngMocks.findInstance(fixture, ChildComponent),
        ChildComponent,
      ),
    ).toBe(false);
    expect(ngMocks.formatText(fixture)).toBe('child');
  });
});
