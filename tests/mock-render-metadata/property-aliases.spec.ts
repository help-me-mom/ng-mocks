import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[propertyAliases]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: listed'],
  outputs: ['changed: listedChange'],
})
class TargetDirective {
  @Input('decorated') public value = 'initial';
  @Output('decoratedChange') public changed =
    new EventEmitter<string>();
}

@Directive({
  selector: '[baseAliases]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class BaseDirective {
  @Output() public inherited = new EventEmitter<string>();
}

@Directive({
  selector: '[childAliases]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildDirective extends BaseDirective {
  @Output('decorated') public changed = new EventEmitter<string>();
}

describe('mock-render-metadata:property-aliases', () => {
  it('distinguishes a child output decorator from inherited outputs during an override', () => {
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    }).overrideDirective(ChildDirective, {
      set: { outputs: ['changed: renamed'] },
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div childAliases (inherited)="record('inherited')"
          (decorated)="record('decorated')" (renamed)="record('renamed')"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    // View Engine and Ivy apply the override at different stages.
    target.changed.emit('sent');
    expect(events.length).toBe(1);
    expect(ngMocks.output(el, 'decorated', undefined)).toBe(
      events[0] === 'decorated' ? target.changed : undefined,
    );
    expect(ngMocks.output(el, 'renamed', undefined)).toBe(
      events[0] === 'renamed' ? target.changed : undefined,
    );
    target.inherited.emit('base');
    expect(ngMocks.output(el, 'inherited', undefined)).toBe(
      events[1] === 'inherited' ? target.inherited : undefined,
    );
  });

  it('reads only the aliases that Angular binds to a decorated field', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div propertyAliases listed="listed" decorated="decorated"
          (listedChange)="record('listed')" (decoratedChange)="record('decorated')"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, TargetDirective);
    target.changed.emit('sent');
    expect(target.value).toBe('decorated');
    expect(events).toEqual(['decorated']);
    expect(ngMocks.input<string>(el, 'decorated')).toBe('decorated');
    expect(ngMocks.output(el, 'decoratedChange')).toBe(
      target.changed,
    );
    expect(ngMocks.input(el, 'listed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'listedChange', undefined),
    ).toBeUndefined();
  });

  it('generates the same property aliases on a mock directive', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div propertyAliases listed="listed" decorated="decorated"
          (listedChange)="record('listed')" (decoratedChange)="record('decorated')"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, TargetDirective);
    target.changed.emit('sent');
    expect(target.value).toBe('decorated');
    expect(events).toEqual(['decorated']);
    expect(ngMocks.input<string>(el, 'decorated')).toBe('decorated');
    expect(ngMocks.output(el, 'decoratedChange')).toBe(
      target.changed,
    );
    expect(ngMocks.input(el, 'listed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'listedChange', undefined),
    ).toBeUndefined();
  });
});
