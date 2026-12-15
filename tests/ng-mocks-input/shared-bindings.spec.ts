import {
  Component,
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-shared-bindings',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @Input('shared') public first?: string;
  @Output('changed') public firstChange = new EventEmitter<string>();
}

@Directive({
  selector: '[other]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class OtherDirective {
  @Input('shared') public second?: string;
  @Output('changed') public secondChange = new EventEmitter<string>();
}

describe('ng-mocks-input:shared bindings', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, OtherDirective],
    });
  });

  it('reads the other input when the first getter throws', () => {
    const fixture = MockRender(
      '<target-shared-bindings other shared="bound"></target-shared-bindings>',
    );
    const element = ngMocks.find(fixture, TargetComponent);
    ngMocks.stubMember(
      ngMocks.get(element, TargetComponent),
      'first',
      () => {
        throw new Error('unreadable');
      },
      'get',
    );

    expect(ngMocks.get(element, OtherDirective).second).toBe('bound');
    expect(ngMocks.input<string>(element, 'shared', undefined)).toBe(
      'bound',
    );
  });

  it('reads the other output when the first getter throws', () => {
    const fixture = MockRender(
      '<target-shared-bindings other></target-shared-bindings>',
    );
    const element = ngMocks.find(fixture, TargetComponent);
    ngMocks.stubMember(
      ngMocks.get(element, TargetComponent),
      'firstChange',
      () => {
        throw new Error('unreadable');
      },
      'get',
    );

    expect(
      ngMocks.output<string>(element, 'changed', undefined),
    ).toBe(ngMocks.get(element, OtherDirective).secondChange);
  });

  it('keeps an explicit undefined from the first input', () => {
    const fixture = MockRender(
      '<target-shared-bindings other shared="bound"></target-shared-bindings>',
    );
    const element = ngMocks.find(fixture, TargetComponent);
    ngMocks.get(element, TargetComponent).first = undefined;

    expect(
      ngMocks.input<string | undefined, string>(
        element,
        'shared',
        'fallback',
      ),
    ).toBeUndefined();
  });
});
