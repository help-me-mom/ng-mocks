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
  selector: '[listedFields]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['left: shared', 'right: shared'],
  outputs: ['leftChanged: sent', 'rightChanged: sent'],
})
class ListedDirective {
  public left = '';
  public right = '';
  public readonly leftChanged = new EventEmitter<string>();
  public readonly rightChanged = new EventEmitter<string>();
}

@Directive({
  selector: '[repeatedFields]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['left: old', 'right: shared', 'left: shared'],
  outputs: [
    'leftChanged: oldChange',
    'rightChanged: sent',
    'leftChanged: sent',
  ],
})
class RepeatedDirective {
  public left = '';
  public right = '';
  public readonly leftChanged = new EventEmitter<string>();
  public readonly rightChanged = new EventEmitter<string>();
}

@Directive({
  selector: '[decoratedFields]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class DecoratedDirective {
  @Input('shared') public left = '';
  @Input('shared') public right = '';
  @Output('sent') public readonly leftChanged =
    new EventEmitter<string>();
  @Output('sent') public readonly rightChanged =
    new EventEmitter<string>();
}

@Directive({
  selector: '[baseFields]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class BaseDirective {
  @Output('sent') public readonly baseChanged =
    new EventEmitter<string>();
}

@Directive({
  selector: '[childFields]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildDirective extends BaseDirective {
  @Output('sent') public readonly changed =
    new EventEmitter<string>();
}

@Directive({
  selector: '[leafFields]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  outputs: ['baseChanged: sent'],
})
class LeafDirective extends ChildDirective {}

@Directive({
  selector: '[inheritedFields]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class InheritedDirective extends LeafDirective {}

describe('mock-render-metadata:shared-aliases', () => {
  // Angular 9-11 also run these specs with View Engine. Ivy maps each
  // public name to one field within a directive.
  if (
    !(ListedDirective as typeof ListedDirective & { ɵdir?: unknown })
      .ɵdir
  ) {
    it('needs Ivy declaration metadata', () => {
      expect('ɵdir' in ListedDirective).toBe(false);
    });

    return;
  }

  afterEach(ngMocks.reset);

  it('uses the same fields for shared aliases when rendering a directive by class', () => {
    TestBed.configureTestingModule({
      declarations: [ListedDirective],
    });
    const events: string[] = [];
    const native = MockRender(
      '<div listedFields shared="bound" (sent)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const original = ngMocks.findInstance(native, ListedDirective);
    expect(original.left).toBe('');
    expect(original.right).toBe('bound');
    original.leftChanged.emit('left');
    original.rightChanged.emit('right');
    expect(events).toEqual(['right']);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [ListedDirective],
    });
    // The generated selector must preserve Angular's choice of field.
    const fixture = MockRender(ListedDirective, {
      shared: 'bound',
      sent: (value: string) => events.push(value),
    });
    const target = fixture.point.componentInstance;
    expect(target.left).toBe(original.left);
    expect(target.right).toBe(original.right);
    target.leftChanged.emit('class left');
    target.rightChanged.emit('class right');
    expect(events).toEqual(['right', 'class right']);
    expect(ngMocks.input(fixture.point, 'shared')).toBe('bound');
    expect(ngMocks.output(fixture.point, 'sent')).toBe(
      target.rightChanged,
    );
  });

  it('keeps the first position of a field when its last alias matches another field', () => {
    TestBed.configureTestingModule({
      declarations: [RepeatedDirective],
    });
    const events: string[] = [];
    const template =
      '<div repeatedFields old="unused" shared="bound" (sent)="record($event)"></div>';
    const real = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const originalEl = ngMocks.find(real, 'div');
    const original = ngMocks.get(originalEl, RepeatedDirective);
    // Angular updates the alias of left without moving it after right.
    expect(original.left).toBe('');
    expect(original.right).toBe('bound');
    original.leftChanged.emit('left');
    original.rightChanged.emit('right');
    expect(events).toEqual(['right']);
    expect(ngMocks.input(originalEl, 'shared')).toBe('bound');
    expect(ngMocks.output(originalEl, 'sent')).toBe(
      original.rightChanged,
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(RepeatedDirective)],
    });
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, RepeatedDirective);
    expect(target.left).toBeUndefined();
    expect(target.right).toBe('bound');
    target.leftChanged.emit('mock left');
    target.rightChanged.emit('mock right');
    expect(events).toEqual(['right', 'mock right']);
    expect(ngMocks.input(el, 'shared')).toBe('bound');
    expect(ngMocks.output(el, 'sent')).toBe(target.rightChanged);
    expect(
      ngMocks.output(el, 'oldChange', undefined),
    ).toBeUndefined();
  });

  it('reads the new field order when Angular recompiles a reflected directive', async () => {
    expect(isNgDef(ListedDirective, 'd')).toBe(true);
    TestBed.overrideDirective(ListedDirective, {
      set: {
        inputs: ['right: shared', 'left: shared'],
        outputs: ['rightChanged: sent', 'leftChanged: sent'],
      },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [ListedDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div listedFields shared="bound" (sent)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ListedDirective);
    expect(target.left).toBe('bound');
    expect(target.right).toBe('');
    target.leftChanged.emit('left');
    target.rightChanged.emit('right');
    expect(events).toEqual(['left']);
    expect(ngMocks.input(el, 'shared')).toBe('bound');
    expect(ngMocks.output(el, 'sent')).toBe(target.leftChanged);
  });

  it('uses the pending field order when mocking a reflected directive', () => {
    expect(isNgDef(ListedDirective, 'd')).toBe(true);
    TestBed.overrideDirective(ListedDirective, {
      set: {
        inputs: ['right: shared', 'left: shared'],
        outputs: ['rightChanged: sent', 'leftChanged: sent'],
      },
    });
    TestBed.configureTestingModule({
      declarations: [MockDirective(ListedDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div listedFields shared="bound" (sent)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ListedDirective);
    expect(target.left).toBe('bound');
    expect(target.right).toBeUndefined();
    target.leftChanged.emit('left');
    target.rightChanged.emit('right');
    expect(events).toEqual(['left']);
    expect(ngMocks.input(el, 'shared')).toBe('bound');
    expect(ngMocks.output(el, 'sent')).toBe(target.leftChanged);
  });

  it('restores a base output when the leaf lists it under the shared alias', () => {
    TestBed.configureTestingModule({
      declarations: [LeafDirective],
    });
    const events: string[] = [];
    const template = '<div leafFields (sent)="record($event)"></div>';
    const real = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const originalEl = ngMocks.find(real, 'div');
    const original = ngMocks.get(originalEl, LeafDirective);
    original.changed.emit('child');
    original.baseChanged.emit('base');
    expect(events).toEqual(['base']);
    expect(ngMocks.output(originalEl, 'sent')).toBe(
      original.baseChanged,
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(LeafDirective)],
    });
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, LeafDirective);
    target.changed.emit('mock child');
    target.baseChanged.emit('mock base');
    expect(events).toEqual(['base', 'mock base']);
    expect(ngMocks.output(el, 'sent')).toBe(target.baseChanged);
  });

  it('inherits the output selected by the nearest declaration', () => {
    TestBed.configureTestingModule({
      declarations: [InheritedDirective],
    });
    const events: string[] = [];
    const template =
      '<div inheritedFields (sent)="record($event)"></div>';
    const real = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const originalEl = ngMocks.find(real, 'div');
    const original = ngMocks.get(originalEl, InheritedDirective);
    original.changed.emit('child');
    original.baseChanged.emit('base');
    expect(events).toEqual(['base']);
    expect(ngMocks.output(originalEl, 'sent')).toBe(
      original.baseChanged,
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(InheritedDirective)],
    });
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, InheritedDirective);
    target.changed.emit('mock child');
    target.baseChanged.emit('mock base');
    expect(events).toEqual(['base', 'mock base']);
    expect(ngMocks.output(el, 'sent')).toBe(target.baseChanged);
  });

  it('preserves the winning decorated fields when generating a mock', () => {
    TestBed.configureTestingModule({
      declarations: [DecoratedDirective],
    });
    const events: string[] = [];
    const template =
      '<div decoratedFields shared="bound" (sent)="record($event)"></div>';
    const real = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const original = ngMocks.findInstance(real, DecoratedDirective);
    expect(original.left).toBe('');
    expect(original.right).toBe('bound');
    original.leftChanged.emit('left');
    original.rightChanged.emit('right');
    expect(events).toEqual(['right']);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(DecoratedDirective)],
    });
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, DecoratedDirective);
    expect(target.left).toBeUndefined();
    expect(target.right).toBe('bound');
    target.leftChanged.emit('mock left');
    target.rightChanged.emit('mock right');
    expect(events).toEqual(['right', 'mock right']);
    expect(ngMocks.input(el, 'shared')).toBe('bound');
    expect(ngMocks.output(el, 'sent')).toBe(target.rightChanged);
  });
});
