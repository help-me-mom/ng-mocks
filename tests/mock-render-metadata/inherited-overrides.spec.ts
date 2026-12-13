import {
  Component,
  Directive,
  EventEmitter,
  Input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isNgDef,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[baseOverrides]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: original'],
  outputs: ['changed: originalChange'],
})
class BaseDirective {
  public value = '';
  public readonly changed = new EventEmitter<string>();
  @Input() public other = '';
}

@Directive({
  selector: '[inheritedOverrides]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildDirective extends BaseDirective {}

@Component({
  selector: 'target-inherited-overrides',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ value }}',
})
class ChildComponent extends BaseDirective {}

describe('mock-render-metadata:inherited-overrides', () => {
  // Angular 9-11 also run these specs with View Engine. Only Ivy
  // inherits the base directive's compiled definition.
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

  it('keeps the existing aliases when Angular recompiles only the base', async () => {
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    TestBed.overrideDirective(BaseDirective, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    });
    const fixture = MockRender(
      '<div inheritedOverrides original="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.value).toBe('bound');
    expect(ngMocks.input<string>(el, 'original', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'originalChange', undefined)).toBe(
      target.changed,
    );
    expect(ngMocks.input(el, 'renamed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'renamedChange', undefined),
    ).toBeUndefined();
  });

  it('reads the inherited aliases after Angular recompiles a reflected directive', async () => {
    expect(isNgDef(ChildDirective, 'd')).toBe(true);
    TestBed.overrideDirective(BaseDirective, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });
    // Recompile the child so Ivy inherits the current bindings from its base.
    TestBed.overrideDirective(ChildDirective, {
      set: { providers: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [ChildDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      '<div inheritedOverrides renamed="bound" (renamedChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.value).toBe('bound');
    target.changed.emit('first');
    expect(events).toEqual(['first']);
    expect(ngMocks.input<string>(el, 'renamed', undefined)).toBe(
      'bound',
    );
    expect(ngMocks.output(el, 'renamedChange', undefined)).toBe(
      target.changed,
    );
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'originalChange', undefined),
    ).toBeUndefined();
  });

  it('binds the current inherited aliases when rendering a component by class', async () => {
    expect(isNgDef(ChildComponent, 'c')).toBe(true);
    TestBed.overrideDirective(BaseDirective, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });
    TestBed.overrideComponent(ChildComponent, {
      set: { providers: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [ChildComponent],
    });
    const events: string[] = [];
    const fixture = MockRender(ChildComponent, {
      renamed: 'bound',
      renamedChange: (value: string) => events.push(value),
    });
    expect(ngMocks.formatText(fixture)).toBe('bound');
    fixture.point.componentInstance.changed.emit('first');
    expect(events).toEqual(['first']);
  });

  it('refreshes a child mock generated while the base override was pending', async () => {
    TestBed.overrideDirective(BaseDirective, {
      set: { inputs: ['value: renamed'] },
    });
    TestBed.overrideDirective(ChildDirective, {
      set: { providers: [] },
    });
    // At this point Angular still has the original compiled child.
    MockDirective(ChildDirective);
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [MockDirective(ChildDirective)],
    });
    const fixture = MockRender(
      '<div inheritedOverrides renamed="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.value).toBe('bound');
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(ngMocks.output(el, 'originalChange')).toBe(target.changed);
  });

  it('refreshes a cached child mock for a base override and restores it after reset', async () => {
    MockDirective(ChildDirective);
    TestBed.overrideDirective(BaseDirective, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });
    TestBed.overrideDirective(ChildDirective, {
      set: { providers: [] },
    });
    await TestBed.compileComponents();
    TestBed.configureTestingModule({
      declarations: [MockDirective(ChildDirective)],
    });
    const first = MockRender(
      '<div inheritedOverrides renamed="before" other="kept"></div>',
    );
    const el = ngMocks.find(first, 'div');
    const target = ngMocks.get(el, ChildDirective);
    expect(target.value).toBe('before');
    expect(target.other).toBe('kept');
    expect(ngMocks.output(el, 'renamedChange', undefined)).toBe(
      target.changed,
    );
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'originalChange', undefined),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(ChildDirective)],
    });
    const second = MockRender(
      '<div inheritedOverrides original="after"></div>',
    );
    const restored = ngMocks.find(second, 'div');
    const original = ngMocks.get(restored, ChildDirective);
    expect(original.value).toBe('after');
    expect(ngMocks.output(restored, 'originalChange')).toBe(
      original.changed,
    );
    expect(
      ngMocks.input(restored, 'renamed', undefined),
    ).toBeUndefined();
    expect(
      ngMocks.output(restored, 'renamedChange', undefined),
    ).toBeUndefined();
  });
});
