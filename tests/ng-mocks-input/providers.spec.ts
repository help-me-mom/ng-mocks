import { Component, InjectionToken, Input } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const UNUSED = new InjectionToken<string>('unused');
let calls = 0;

@Component({
  selector: 'target-ng-mocks-input-providers',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  providers: [
    {
      provide: UNUSED,
      useFactory: () => {
        calls += 1;

        return 'unused';
      },
    },
  ],
})
class TargetComponent {
  @Input() public value = 'default';
}

describe('ng-mocks-input:providers', () => {
  beforeEach(() => {
    calls = 0;

    return MockBuilder(TargetComponent);
  });

  it('does not instantiate unrelated providers during input lookup', () => {
    const fixture = MockRender(TargetComponent, { value: 'bound' });
    expect(calls).toBe(0);
    expect(ngMocks.input(fixture.point, 'missing', null)).toBeNull();
    expect(ngMocks.input(fixture.point, 'value')).toBe('bound');
    expect(calls).toBe(0);

    expect(ngMocks.get(fixture.point, UNUSED)).toBe('unused');
    expect(calls).toBe(1);
  });

  it('does not instantiate unrelated providers during output lookup', () => {
    const fixture = MockRender(TargetComponent);
    expect(ngMocks.output(fixture.point, 'missing', null)).toBeNull();
    expect(calls).toBe(0);
  });
});
