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

@Directive({
  selector: '[baseBindings]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class BaseBindingsDirective {
  @Input('shared') public baseValue = '';
  @Output('sent') public baseChanged = new EventEmitter<string>();
}

@Directive({
  selector: '[childBindings]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildBindingsDirective extends BaseBindingsDirective {
  @Input('shared') public value = '';
  @Output('sent') public changed = new EventEmitter<string>();
}

@Directive({
  selector: '[leafBindings]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LeafBindingsDirective extends ChildBindingsDirective {
  @Input('shared') public baseValue = '';
}

describe('mock-render-metadata:property-aliases', () => {
  it('matches Angular when a redeclared field shares an alias with the intermediate class', () => {
    TestBed.configureTestingModule({
      declarations: [LeafBindingsDirective],
    });
    const native = MockRender(
      '<div leafBindings shared="bound"></div>',
    );
    const real = ngMocks.findInstance(native, LeafBindingsDirective);
    // View Engine keeps the intermediate field. Ivy binds the redeclared field.
    expect([real.value, real.baseValue].sort()).toEqual([
      '',
      'bound',
    ]);
    expect(ngMocks.input(ngMocks.find(native, 'div'), 'shared')).toBe(
      'bound',
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(LeafBindingsDirective)],
    });
    const fixture = MockRender(
      '<div leafBindings shared="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, LeafBindingsDirective);
    expect(target.baseValue === 'bound').toBe(
      real.baseValue === 'bound',
    );
    expect(target.value === 'bound').toBe(real.value === 'bound');
    expect(ngMocks.input<string>(el, 'shared', undefined)).toBe(
      'bound',
    );
  });

  it('binds the child fields when they reuse inherited aliases', () => {
    TestBed.configureTestingModule({
      declarations: [ChildBindingsDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div childBindings shared="bound" (sent)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildBindingsDirective);

    // Only the child fields receive the binding and the listener.
    expect(target.value).toBe('bound');
    expect(target.baseValue).not.toBe('bound');
    target.baseChanged.emit('base');
    target.changed.emit('child');
    expect(events).toEqual(['child']);
    expect(ngMocks.input<string>(el, 'shared', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'sent', undefined)).toBe(
      target.changed,
    );
  });

  it('keeps the child bindings when mocking a directive with inherited aliases', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(ChildBindingsDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div childBindings shared="bound" (sent)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildBindingsDirective);

    expect(target.value).toBe('bound');
    expect(target.baseValue).not.toBe('bound');
    target.baseChanged.emit('base');
    target.changed.emit('child');
    expect(events).toEqual(['child']);
    expect(ngMocks.input<string>(el, 'shared', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'sent', undefined)).toBe(
      target.changed,
    );
  });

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
