import {
  Component,
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-own-overrides',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: original'],
  outputs: ['changed: originalChange'],
  template: '{{ value }}',
})
class TargetComponent {
  public value = 'initial';
  public readonly changed = new EventEmitter<string>();
}

@Directive({
  selector: '[ownOverrides]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: original'],
  outputs: ['changed: originalChange'],
})
class TargetDirective {
  public value = 'initial';
  public readonly changed = new EventEmitter<string>();
  @Input() public other = '';
  @Output() public readonly otherChange = new EventEmitter<string>();
}

describe('mock-render-metadata:own-overrides', () => {
  it('resolves the current aliases and matches the directive bindings Angular retained', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    }).overrideDirective(TargetDirective, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });

    const events: string[] = [];
    const fixture = MockRender(
      '<div ownOverrides renamed="bound" other="another" (otherChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, TargetDirective);
    expect(target.value).toBe('bound');
    expect(ngMocks.input<string>(el, 'renamed')).toBe('bound');
    expect(ngMocks.output(el, 'renamedChange')).toBe(target.changed);
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'originalChange', undefined),
    ).toBeUndefined();
    // View Engine applies set after merging decorators. Ivy merges them afterwards.
    expect(ngMocks.input<string>(el, 'other', undefined)).toBe(
      target.other || undefined,
    );
    target.otherChange.emit('changed');
    expect(ngMocks.output(el, 'otherChange', undefined)).toBe(
      events.length > 0 ? target.otherChange : undefined,
    );
  });

  it('binds the current component aliases when rendering the class', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    }).overrideComponent(TargetComponent, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });

    const events: string[] = [];
    const fixture = MockRender(TargetComponent, {
      renamed: 'bound',
      renamedChange: (value: string) => events.push(value),
    });
    expect(ngMocks.formatText(fixture)).toBe('bound');
    fixture.point.componentInstance.changed.emit('first');
    expect(events).toEqual(['first']);
  });

  it('keeps outputs when the class input list is cleared', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    }).overrideDirective(TargetDirective, { set: { inputs: [] } });

    const fixture = MockRender(
      '<div ownOverrides original="ignored" other="bound"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, TargetDirective);
    expect(target.value).toBe('initial');
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(ngMocks.input<string>(el, 'other', undefined)).toBe(
      target.other || undefined,
    );
    expect(ngMocks.output(el, 'originalChange')).toBe(target.changed);
  });

  it('clears explicitly undefined inputs and keeps omitted outputs', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    }).overrideDirective(TargetDirective, {
      set: { inputs: undefined },
    });

    const fixture = MockRender(
      '<div ownOverrides original="ignored"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, TargetDirective);
    expect(target.value).toBe('initial');
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(ngMocks.output(el, 'originalChange')).toBe(target.changed);
  });

  it('clears explicitly undefined outputs and keeps omitted inputs', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    }).overrideComponent(TargetComponent, {
      set: { outputs: undefined },
    });

    const events: string[] = [];
    const fixture = MockRender(
      '<target-own-overrides original="bound" (originalChange)="record($event)"></target-own-overrides>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, TargetComponent);
    const target = ngMocks.get(el, TargetComponent);
    expect(target.value).toBe('bound');
    expect(ngMocks.input<string>(el, 'original')).toBe('bound');
    target.changed.emit('ignored');
    expect(events).toEqual([]);
    expect(
      ngMocks.output(el, 'originalChange', undefined),
    ).toBeUndefined();
  });

  it('exposes only the aliases Angular binds to a decorated field', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    }).overrideDirective(TargetDirective, {
      set: {
        inputs: ['other: renamed'],
        outputs: ['otherChange: renamedChange'],
      },
    });

    const events: string[] = [];
    const fixture = MockRender(
      `<div ownOverrides other="decorated" renamed="renamed"
          (otherChange)="record('decorated')" (renamedChange)="record('renamed')"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, TargetDirective);
    // View Engine and Ivy apply the decorator and class aliases in different orders.
    target.otherChange.emit('changed');
    expect(events).toEqual([target.other]);
    expect(ngMocks.input<string>(el, 'other', undefined)).toBe(
      target.other === 'decorated' ? 'decorated' : undefined,
    );
    expect(ngMocks.input<string>(el, 'renamed', undefined)).toBe(
      target.other === 'renamed' ? 'renamed' : undefined,
    );
    expect(ngMocks.output(el, 'otherChange', undefined)).toBe(
      events[0] === 'decorated' ? target.otherChange : undefined,
    );
    expect(ngMocks.output(el, 'renamedChange', undefined)).toBe(
      events[0] === 'renamed' ? target.otherChange : undefined,
    );
  });

  it('applies remove and add in registration order and restores aliases after reset', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    TestBed.overrideDirective(TargetDirective, {
      remove: {
        inputs: ['value: original'],
        outputs: ['changed: originalChange'],
      },
    });
    TestBed.overrideDirective(TargetDirective, {
      add: {
        inputs: ['value: added'],
        outputs: ['changed: addedChange'],
      },
    });

    const first = MockRender(
      '<div ownOverrides added="before" other="another"></div>',
    );
    const overridden = ngMocks.find(first, 'div');
    expect(ngMocks.input(overridden, 'other')).toBe('another');
    expect(ngMocks.output(overridden, 'otherChange')).toBe(
      ngMocks.get(overridden, TargetDirective).otherChange,
    );
    expect(ngMocks.input<string>(overridden, 'added')).toBe('before');
    expect(ngMocks.output(overridden, 'addedChange')).toBe(
      ngMocks.get(overridden, TargetDirective).changed,
    );
    expect(
      ngMocks.input(overridden, 'original', undefined),
    ).toBeUndefined();
    expect(
      ngMocks.output(overridden, 'originalChange', undefined),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    const second = MockRender(
      '<div ownOverrides original="after"></div>',
    );
    const restored = ngMocks.find(second, 'div');
    expect(ngMocks.input(restored, 'original')).toBe('after');
    expect(ngMocks.output(restored, 'originalChange')).toBe(
      ngMocks.get(restored, TargetDirective).changed,
    );
    expect(
      ngMocks.input(restored, 'added', undefined),
    ).toBeUndefined();
    expect(
      ngMocks.output(restored, 'addedChange', undefined),
    ).toBeUndefined();
  });

  it('binds a delayed factory to the active aliases before and after reset', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    const render = MockRenderFactory(
      TargetComponent,
      ['original', 'originalChange', 'renamed', 'renamedChange'],
      { configureTestBed: false },
    );
    TestBed.overrideComponent(TargetComponent, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });

    const events: string[] = [];
    const first = render({
      renamed: 'bound',
      renamedChange: (value: string) => events.push(value),
    });
    expect(ngMocks.formatText(first)).toBe('bound');
    first.point.componentInstance.changed.emit('first');
    expect(events).toEqual(['first']);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    const second = render({
      original: 'restored',
      originalChange: (value: string) => events.push(value),
    });
    expect(ngMocks.formatText(second)).toBe('restored');
    second.point.componentInstance.changed.emit('second');
    expect(events).toEqual(['first', 'second']);
  });

  it('updates a delayed directive factory when only the output changes', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    const render = MockRenderFactory(
      TargetDirective,
      ['original', 'sent'],
      {
        configureTestBed: false,
      },
    );
    TestBed.overrideDirective(TargetDirective, {
      set: { outputs: ['changed: sent'] },
    });

    const events: string[] = [];
    const fixture = render({
      original: 'bound',
      sent: (value: string) => events.push(value),
    });
    expect(fixture.point.componentInstance.value).toBe('bound');
    fixture.point.componentInstance.changed.emit('sent');
    expect(events).toEqual(['sent']);
  });

  it('retains the installed declaration when the global wrapper cache is disabled', () => {
    ngMocks.config({ mockRenderCacheSize: 0 });
    try {
      TestBed.configureTestingModule({
        declarations: [TargetComponent],
      });
      const render = MockRenderFactory(TargetComponent, ['original']);
      const installed = render.declaration;

      expect(ngMocks.formatText(render({ original: 'first' }))).toBe(
        'first',
      );
      expect(ngMocks.formatText(render({ original: 'second' }))).toBe(
        'second',
      );
      expect(render.declaration).toBe(installed);
    } finally {
      ngMocks.config({ mockRenderCacheSize: null });
    }
  });

  it('rebuilds the wrapper when only the component selector changes', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    const original = MockRenderFactory(
      TargetComponent,
      ['original'],
      {
        configureTestBed: false,
      },
    );
    TestBed.overrideComponent(TargetComponent, {
      set: { selector: 'renamed-target' },
    });

    const current = MockRenderFactory(TargetComponent, ['original']);
    expect(current.declaration).not.toBe(original.declaration);
    expect(
      MockRenderFactory(TargetComponent, ['original']).declaration,
    ).toBe(current.declaration);
    const fixture = current({ original: 'bound' });
    expect(fixture.point.nativeElement.localName).toBe(
      'renamed-target',
    );
    expect(ngMocks.formatText(fixture)).toBe('bound');
  });

  it('rebuilds the wrapper when only the component aliases change', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    // Both factories request the same keys, but only the second can bind them.
    const bindings = ['renamed', 'renamedChange'];
    const original = MockRenderFactory(TargetComponent, bindings, {
      configureTestBed: false,
    });
    TestBed.overrideComponent(TargetComponent, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });

    const current = MockRenderFactory(TargetComponent, bindings);
    expect(current.declaration).not.toBe(original.declaration);
    expect(
      MockRenderFactory(TargetComponent, bindings).declaration,
    ).toBe(current.declaration);
    const events: string[] = [];
    const fixture = current({
      renamed: 'bound',
      renamedChange: (value: string) => events.push(value),
    });
    expect(fixture.point.componentInstance.value).toBe('bound');
    fixture.point.componentInstance.changed.emit('second');
    expect(events).toEqual(['second']);
  });
});
