import { Directive, EventEmitter } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isNgDef,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[baseBindings]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: original'],
  outputs: ['changed: originalChange'],
})
class BaseDirective {
  public value = '';
  public readonly changed = new EventEmitter<string>();
}

@Directive({
  selector: '[redeclaredBindings]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: original', 'other'],
  outputs: ['changed: originalChange', 'otherChange'],
})
class ChildDirective extends BaseDirective {
  public other = '';
  public readonly otherChange = new EventEmitter<string>();
}

describe('mock-render-metadata:redeclared-bindings', () => {
  // Angular 9-11 also run these specs with View Engine. Ivy merges
  // inherited public names after it compiles the child's own bindings.
  if (
    !(ChildDirective as typeof ChildDirective & { ɵdir?: unknown })
      .ɵdir
  ) {
    it('needs Ivy declaration metadata', () => {
      expect('ɵdir' in ChildDirective).toBe(false);
    });

    return;
  }

  afterEach(ngMocks.reset);

  it('reads the inherited bindings when TestBed clears the child lists', async () => {
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    TestBed.overrideDirective(ChildDirective, {
      set: { inputs: [], outputs: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div redeclaredBindings original="bound" other="ignored"
            (originalChange)="record($event)" (otherChange)="record($event)"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.value).toBe('bound');
    expect(target.other).toBe('');
    target.changed.emit('kept');
    target.otherChange.emit('ignored');
    expect(events).toEqual(['kept']);
    expect(ngMocks.input<string>(el, 'original', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'originalChange', undefined)).toBe(
      target.changed,
    );
    expect(ngMocks.input(el, 'other', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'otherChange', undefined),
    ).toBeUndefined();
  });

  it('keeps the inherited names on a mock when TestBed renames the child bindings', async () => {
    TestBed.overrideDirective(ChildDirective, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [MockDirective(ChildDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div redeclaredBindings original="base" (originalChange)="record($event)"></div>
       <div redeclaredBindings renamed="child" (renamedChange)="record($event)"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const [base, child] = ngMocks.findAll(fixture, 'div');
    const first = ngMocks.get(base, ChildDirective);
    const second = ngMocks.get(child, ChildDirective);
    expect(first.value).toBe('base');
    expect(second.value).toBe('child');
    first.changed.emit('first');
    second.changed.emit('second');
    expect(events).toEqual(['first', 'second']);
    expect(ngMocks.input<string>(child, 'original', undefined)).toBe(
      'child',
    );
    expect(ngMocks.output(child, 'originalChange', undefined)).toBe(
      second.changed,
    );
  });
});
