import { Component, Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_ASYNC_VALIDATORS,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

import {
  isMockControlValueAccessor,
  isMockValidator,
  MockDirective,
  ngMocks,
} from 'ng-mocks';

const calls: string[] = [];

@Directive({
  selector: '[inert]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class InertDirective {}

const providers = [
  {
    provide: NG_VALIDATORS,
    multi: true,
    useFactory: () => {
      calls.push('validator');

      return () => null;
    },
  },
  {
    provide: NG_ASYNC_VALIDATORS,
    multi: true,
    useFactory: () => {
      calls.push('async validator');

      return () => Promise.resolve(null);
    },
  },
  {
    provide: NG_VALUE_ACCESSOR,
    multi: true,
    useFactory: () => {
      calls.push('accessor');

      return {};
    },
  },
];

@Component({
  selector: 'target-ng-mocks-ancestor-providers',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<div inert></div>',
  providers,
})
class TargetComponent {}

@Directive({
  selector: '[unrelated]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers,
})
class UnrelatedDirective {}

@Component({
  selector: 'target-ng-mocks-same-node-providers',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<div inert unrelated></div>',
})
class SameNodeComponent {}

describe('ng-mocks-change:ancestor-providers', () => {
  beforeEach(() => {
    calls.length = 0;
  });

  it('keeps unused form providers lazy on a parent element', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, InertDirective],
    });
    TestBed.createComponent(TargetComponent).detectChanges();
    expect(calls).toEqual([]);
  });

  it('only connects a mock directive to local form providers', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(InertDirective)],
    });
    TestBed.createComponent(TargetComponent).detectChanges();
    expect(calls).toEqual([]);
  });

  it('keeps form providers lazy on a sibling directive', () => {
    TestBed.configureTestingModule({
      declarations: [
        SameNodeComponent,
        InertDirective,
        UnrelatedDirective,
      ],
    });
    TestBed.createComponent(SameNodeComponent).detectChanges();
    expect(calls).toEqual([]);
  });

  it('keeps sibling form providers lazy when a directive is mocked', () => {
    TestBed.configureTestingModule({
      declarations: [
        SameNodeComponent,
        MockDirective(InertDirective),
        UnrelatedDirective,
      ],
    });
    TestBed.createComponent(SameNodeComponent).detectChanges();
    expect(calls).toEqual([]);
  });

  it('connects a mock to its own form providers without an NgControl', () => {
    TestBed.configureTestingModule({
      declarations: [
        SameNodeComponent,
        InertDirective,
        MockDirective(UnrelatedDirective),
      ],
    });
    const fixture = TestBed.createComponent(SameNodeComponent);
    fixture.detectChanges();
    const element = ngMocks.find(fixture.debugElement, '[unrelated]');
    const mock = ngMocks.get(element, UnrelatedDirective);
    // Older Angular versions type the multi token as one accessor.
    const accessors = element.injector.get(
      NG_VALUE_ACCESSOR,
    ) as ControlValueAccessor & ControlValueAccessor[];
    const values: string[] = [];

    accessors[0].registerOnChange((value: string) =>
      values.push(value),
    );
    if (isMockControlValueAccessor(mock)) {
      mock.__simulateChange('updated');
    }

    expect(values).toEqual(['updated']);
    expect(isMockValidator(mock)).toBe(true);
    expect(calls).toEqual([]);
  });
});
