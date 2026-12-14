import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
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

@Directive({
  selector: '[middleBindings]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class MiddleDirective extends BaseDirective {
  @Input('original') public selected = '';
  @Output('originalChange') public readonly selectedChange =
    new EventEmitter<string>();
}

@Directive({
  selector: '[leafBindings]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: original'],
  outputs: ['changed: originalChange'],
})
class LeafDirective extends MiddleDirective {}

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

  it('reads the intermediate fields after TestBed clears the lists on a reflected leaf', async () => {
    // The leaf restores the base fields until the override exposes the middle fields.
    expect(isNgDef(LeafDirective, 'd')).toBe(true);
    TestBed.overrideDirective(LeafDirective, {
      set: { inputs: [], outputs: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({ declarations: [LeafDirective] });
    const events: string[] = [];
    const fixture = MockRender(
      '<div leafBindings original="bound" (originalChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, LeafDirective);
    expect(target.value).toBe('');
    expect(target.selected).toBe('bound');
    target.changed.emit('base');
    target.selectedChange.emit('middle');
    expect(events).toEqual(['middle']);
    expect(ngMocks.input<string>(el, 'original')).toBe('bound');
    expect(ngMocks.output(el, 'originalChange')).toBe(
      target.selectedChange,
    );
  });

  it('uses the intermediate fields when mocking a leaf with a pending override', () => {
    expect(isNgDef(LeafDirective, 'd')).toBe(true);
    TestBed.overrideDirective(LeafDirective, {
      set: { inputs: [], outputs: [] },
    });
    TestBed.configureTestingModule({
      declarations: [MockDirective(LeafDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div leafBindings original="bound" (originalChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, LeafDirective);
    expect(target.value).toBeUndefined();
    expect(target.selected).toBe('bound');
    target.changed.emit('base');
    target.selectedChange.emit('middle');
    expect(events).toEqual(['middle']);
    expect(ngMocks.input<string>(el, 'original')).toBe('bound');
    expect(ngMocks.output(el, 'originalChange')).toBe(
      target.selectedChange,
    );
  });

  it('keeps the intermediate fields when both base and leaf overrides are pending', () => {
    expect(isNgDef(LeafDirective, 'd')).toBe(true);
    TestBed.overrideDirective(BaseDirective, {
      set: { inputs: [], outputs: [] },
    });
    TestBed.overrideDirective(LeafDirective, {
      set: { inputs: [], outputs: [] },
    });
    // The middle directive declares both aliases independently of the two lists.
    TestBed.configureTestingModule({
      declarations: [MockDirective(LeafDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div leafBindings original="bound" (originalChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, LeafDirective);
    expect(target.value).toBeUndefined();
    expect(target.selected).toBe('bound');
    target.selectedChange.emit('middle');
    expect(events).toEqual(['middle']);
    expect(ngMocks.input<string>(el, 'original')).toBe('bound');
    expect(ngMocks.output(el, 'originalChange')).toBe(
      target.selectedChange,
    );
  });

  it('reads the new fields after TestBed recompiles both the base and the child', async () => {
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    // The public names stay the same while the base now selects different fields.
    TestBed.overrideDirective(BaseDirective, {
      set: {
        inputs: ['other: original'],
        outputs: ['otherChange: originalChange'],
      },
    });
    TestBed.overrideDirective(ChildDirective, {
      set: { inputs: [], outputs: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div redeclaredBindings original="bound" (originalChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.value).toBe('');
    expect(target.other).toBe('bound');
    target.changed.emit('old');
    target.otherChange.emit('new');
    expect(events).toEqual(['new']);
    expect(ngMocks.input<string>(el, 'original')).toBe('bound');
    expect(ngMocks.output(el, 'originalChange')).toBe(
      target.otherChange,
    );
  });

  it('keeps the bindings that move from the child to its base during recompilation', async () => {
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    // The base now supplies the exact fields removed from the child lists.
    TestBed.overrideDirective(BaseDirective, {
      set: { inputs: ['other'], outputs: ['otherChange'] },
    });
    TestBed.overrideDirective(ChildDirective, {
      set: { inputs: [], outputs: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div redeclaredBindings other="bound" (otherChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.other).toBe('bound');
    target.otherChange.emit('current');
    expect(events).toEqual(['current']);
    expect(ngMocks.input<string>(el, 'other', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'otherChange', undefined)).toBe(
      target.otherChange,
    );
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'originalChange', undefined),
    ).toBeUndefined();
  });

  it('keeps the compiled child bindings when TestBed later clears only the base lists', async () => {
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    TestBed.overrideDirective(ChildDirective, {
      set: { inputs: [], outputs: [] },
    });
    await TestBed.compileComponents();
    // Read the lazy child definition while it still inherits the original aliases.
    expect(
      (ChildDirective as typeof ChildDirective & { ɵdir?: unknown })
        .ɵdir,
    ).toBeDefined();
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    TestBed.overrideDirective(BaseDirective, {
      set: { inputs: [], outputs: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div redeclaredBindings original="bound" (originalChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.value).toBe('bound');
    target.changed.emit('kept');
    expect(events).toEqual(['kept']);
    expect(ngMocks.input<string>(el, 'original', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'originalChange', undefined)).toBe(
      target.changed,
    );
  });

  it('does not restore child-only bindings from a previous compilation during a pending override', async () => {
    TestBed.overrideDirective(BaseDirective, {
      set: {
        inputs: ['value: original'],
        outputs: ['changed: originalChange'],
      },
    });
    TestBed.overrideDirective(ChildDirective, {
      set: { providers: [] },
    });
    await TestBed.compileComponents();
    expect(
      (ChildDirective as typeof ChildDirective & { ɵdir?: unknown })
        .ɵdir,
    ).toBeDefined();

    // Generate the mock before TestBed compiles the new child lists.
    TestBed.overrideDirective(ChildDirective, {
      set: { inputs: [], outputs: [] },
    });
    TestBed.configureTestingModule({
      declarations: [MockDirective(ChildDirective)],
    });
    const fixture = MockRender(
      '<div redeclaredBindings original="bound" other="ignored"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.value).toBe('bound');
    expect(ngMocks.output(el, 'originalChange')).toBe(target.changed);
    expect(ngMocks.input(el, 'other', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'otherChange', undefined),
    ).toBeUndefined();
  });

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
