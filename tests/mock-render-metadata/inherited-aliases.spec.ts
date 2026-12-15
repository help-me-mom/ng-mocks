import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[baseAliases]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class BaseDirective {
  @Input('baseValue') public value = '';
  @Output('baseChange') public changed = new EventEmitter<string>();
}

@Directive({
  selector: '[childAliases]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: childValue'],
  outputs: ['changed: childChange'],
})
class ChildDirective extends BaseDirective {}

@Directive({
  selector: '[listedAliases]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: first', 'value: second'],
  outputs: ['changed: firstChange', 'changed: secondChange'],
})
class ListedDirective {
  public value = '';
  public changed = new EventEmitter<string>();
}

@Directive({
  selector: '[decoratedAliases]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: first', 'value: second'],
  outputs: ['changed: firstChange', 'changed: secondChange'],
})
class DecoratedDirective {
  @Input('first') public value = '';
  @Output('firstChange') public changed = new EventEmitter<string>();
}

describe('mock-render-metadata:inherited-aliases', () => {
  // Angular 9–11 also run these files with View Engine, which lacks Ivy binding metadata.
  const definition = (
    ChildDirective as typeof ChildDirective & { ɵdir?: unknown }
  ).ɵdir;
  if (!definition) {
    it('needs Ivy directive metadata', () => {
      expect(definition).toBeUndefined();
    });

    return;
  }

  it('keeps the property decorator when it restores the first listed alias', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(DecoratedDirective)],
    });
    const fixture = MockRender(
      '<div decoratedAliases first="bound"></div>',
    );
    const element = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(element, DecoratedDirective);
    expect(target.value).toBe('bound');
    expect(ngMocks.input(element, 'first')).toBe('bound');
    expect(ngMocks.output(element, 'firstChange')).toBe(
      target.changed,
    );
    expect(
      ngMocks.output(element, 'secondChange', undefined),
    ).toBeUndefined();
  });

  it('uses the last alias when one class lists the same field twice', () => {
    TestBed.configureTestingModule({
      declarations: [ListedDirective],
    });
    const events: string[] = [];
    const template = `<div listedAliases first="unused" (firstChange)="record('first')"
                        (secondChange)="record('second')"></div>`;
    const real = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const original = ngMocks.findInstance(real, ListedDirective);
    expect(original.value).toBe('');
    original.changed.emit('real');
    expect(events).toEqual(['second']);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(ListedDirective)],
    });
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const element = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(element, ListedDirective);
    expect(target.value).toBeUndefined();
    target.changed.emit('mock');
    expect(events).toEqual(['second', 'second']);
    expect(
      ngMocks.output(element, 'firstChange', undefined),
    ).toBeUndefined();
    expect(ngMocks.output(element, 'secondChange')).toBe(
      target.changed,
    );
  });

  it('keeps a field write made before the first check when both aliases bind it', () => {
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    });
    const fixture = MockRender(ChildDirective, undefined, false);

    // Both aliases receive an initial write. The later one must not erase the supplied value.
    fixture.componentInstance.value = 'first';
    fixture.detectChanges();

    expect(fixture.point.componentInstance.value).toBe('first');
    expect(ngMocks.input(fixture.point, 'baseValue')).toBe('first');
    expect(ngMocks.input(fixture.point, 'childValue')).toBe('first');
  });

  it('binds both inherited and local names to the same fields in Angular', () => {
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div childAliases baseValue="base" (baseChange)="record('base')"></div>
       <div childAliases childValue="child" (childChange)="record('child')"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const [base, child] = ngMocks.findInstances(
      fixture,
      ChildDirective,
    );
    expect(base.value).toBe('base');
    expect(child.value).toBe('child');
    base.changed.emit('first');
    child.changed.emit('second');
    expect(events).toEqual(['base', 'child']);
  });

  it('preserves both names of each field on a generated directive', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(ChildDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div childAliases baseValue="base" (baseChange)="record('base')"></div>
       <div childAliases childValue="child" (childChange)="record('child')"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const [base, child] = ngMocks.findAll(fixture, 'div');
    const first = ngMocks.get(base, ChildDirective);
    const second = ngMocks.get(child, ChildDirective);
    expect(first.value).toBe('base');
    expect(second.value).toBe('child');
    first.changed.emit('first');
    second.changed.emit('second');
    expect(events).toEqual(['base', 'child']);
    expect(ngMocks.input(base, 'childValue')).toBe('base');
    expect(ngMocks.input(child, 'baseValue')).toBe('child');
    expect(ngMocks.output(base, 'childChange')).toBe(first.changed);
    expect(ngMocks.output(child, 'baseChange')).toBe(second.changed);
  });
});
