import {
  Component,
  Directive,
  EventEmitter,
  InjectionToken,
  Input,
  Output,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const UNUSED = new InjectionToken<string>('unused');
let calls = 0;

@Directive({
  selector: '[other-ng-mocks-input]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class OtherDirective {
  @Input() public value = 'other';
  @Output() public changed = new EventEmitter<string>();
}

@Component({
  selector: 'target-ng-mocks-input-providers',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  providers: [
    {
      provide: OtherDirective,
      useValue: { value: 'provider', changed: 'provider' },
    },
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
  @Output() public changed = new EventEmitter<string>();
}

describe('ng-mocks-input:providers', () => {
  beforeEach(() => {
    calls = 0;

    return MockBuilder(TargetComponent);
  });

  it('ignores a directive selector when the class is only a provider', () => {
    const fixture = MockRender(TargetComponent);
    expect(ngMocks.get(fixture.point, OtherDirective).value).toBe(
      'provider',
    );
    expect(ngMocks.reveal(['other-ng-mocks-input'], null)).toBeNull();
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
    expect(ngMocks.output(fixture.point, 'changed')).toBe(
      fixture.point.componentInstance.changed,
    );
    expect(calls).toBe(0);
  });
});
