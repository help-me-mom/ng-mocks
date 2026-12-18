import {
  Component,
  Directive,
  EventEmitter,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  MockComponent,
  MockDirective,
  MockModule,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[generatedOverrides]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: original'],
  outputs: ['changed: originalChange'],
})
class TargetDirective {
  public value = '';
  public extra = '';
  public readonly changed = new EventEmitter<string>();
}

@Component({
  selector: 'target-generated-overrides',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs: ['value: original'],
  template: '',
})
class TargetComponent {
  public value = '';
}

@NgModule({
  declarations: [TargetDirective],
  exports: [TargetDirective],
})
class TargetModule {}

@NgModule({ imports: [TargetModule], exports: [TargetModule] })
class ParentModule {}

describe('mock-render-metadata:generated-overrides', () => {
  afterEach(ngMocks.reset);

  it('binds inputs and outputs added by a subclass of a generated mock', () => {
    const Base = MockComponent(TargetComponent);
    @Component({
      selector: 'custom-generated-target',
      template: '',
      inputs: ['extra: extraValue'],
      outputs: ['changed: extraChange'],
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class CustomComponent extends Base {
      public extra = '';
      public readonly changed = new EventEmitter<string>();
    }

    TestBed.configureTestingModule({
      declarations: [CustomComponent],
    });
    const events: string[] = [];
    const fixture = MockRender(CustomComponent, {
      extraValue: 'bound',
      extraChange: (event: string) => events.push(event),
    });
    const target = fixture.point.componentInstance;
    expect(target.extra).toBe('bound');
    target.changed.emit('sent');
    expect(events).toEqual(['sent']);
  });

  it('prefers the registered source when an imported module exports a renamed mock', () => {
    const mock = MockComponent(TargetComponent);
    @NgModule({ declarations: [mock], exports: [mock] })
    class MockExportsModule {}

    TestBed.configureTestingModule({
      declarations: [TargetComponent],
      imports: [MockExportsModule],
    }).overrideComponent(mock, { set: { selector: 'renamed-mock' } });

    const fixture = MockRender(TargetComponent, { original: 'real' });
    expect(fixture.point.nativeElement.tagName).toBe(
      'TARGET-GENERATED-OVERRIDES',
    );
    const target = fixture.point.componentInstance;
    expect(isMockOf(target, TargetComponent, 'c')).toBe(false);
    expect(target.value).toBe('real');
  });

  it('prefers the requested component when another module exports a renamed mock first', () => {
    const mock = MockComponent(TargetComponent);
    @NgModule({ declarations: [mock], exports: [mock] })
    class RenamedMockModule {}
    @NgModule({
      declarations: [TargetComponent],
      exports: [TargetComponent],
    })
    class RealExportsModule {}
    @NgModule({
      imports: [RealExportsModule],
      exports: [RealExportsModule],
    })
    class PublicModule {}

    TestBed.configureTestingModule({
      imports: [RenamedMockModule, PublicModule],
    }).overrideComponent(mock, { set: { selector: 'renamed-mock' } });

    const fixture = MockRender(TargetComponent, { original: 'real' });
    expect(fixture.point.nativeElement.tagName).toBe(
      'TARGET-GENERATED-OVERRIDES',
    );
    const target = fixture.point.componentInstance;
    expect(isMockOf(target, TargetComponent, 'c')).toBe(false);
    expect(target.value).toBe('real');
  });

  it('keeps the installed injector when a later mock uses the same selector and bindings', () => {
    class Dependency {}
    const render = MockRenderFactory(TargetComponent, ['original']);
    render.configureTestBed();
    TestBed.configureTestingModule({
      declarations: [MockComponent(TargetComponent)],
      providers: [
        { provide: Dependency, useFactory: () => new Dependency() },
      ],
    });
    const before = ngMocks.get(Dependency);
    const fixture = render({ original: 'bound' });
    expect(fixture.debugElement.injector.get(Dependency)).toBe(
      before,
    );
    expect(fixture.point.componentInstance.value).toBe('bound');
  });

  it('retains the active input when an override adds to a mock with a shared alias', () => {
    @Component({
      selector: 'shared-mock-alias',
      template: '',
      inputs: ['left: shared', 'right: shared', 'plain'],
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class SharedComponent {
      public left = '';
      public right = '';
      public plain = '';
    }

    const mock = MockComponent(SharedComponent);
    TestBed.configureTestingModule({
      declarations: [mock],
    }).overrideComponent(mock, {
      add: { inputs: ['extra'] },
    });
    const fixture = MockRender(SharedComponent, {
      shared: 'bound',
      plain: 'plain',
      extra: 'extra',
    });
    expect(ngMocks.input(fixture.point, 'shared')).toBe('bound');
    expect(fixture.point.componentInstance.plain).toBe('plain');
    expect(ngMocks.input(fixture.point, 'extra')).toBe('extra');
  });

  it('retains the installed wrapper when a bound attribute selects the mock directive', () => {
    @Directive({
      selector: '[target]',
      inputs: ['target'],
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class BoundDirective {
      public target = '';
    }

    const render = MockRenderFactory(BoundDirective, ['target']);
    render.configureTestBed();
    const wrapper = render.declaration;
    TestBed.configureTestingModule({
      declarations: [MockDirective(BoundDirective)],
    });
    const fixture = render({ target: 'bound' });

    expect(render.declaration).toBe(wrapper);
    expect(fixture.point.componentInstance.target).toBe('bound');
  });

  it('keeps an installed wrapper when the generated mock normalizes an output alias', () => {
    @Component({
      selector: 'late-output',
      template: '',
      outputs: ['changed: originalChange', 'saved: originalSave'],
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class OutputComponent {
      public changed = new EventEmitter<string>();
      public saved = new EventEmitter<string>();
    }
    const render = MockRenderFactory(OutputComponent, [
      'originalChange',
      'originalSave',
    ]);
    render.configureTestBed();
    const wrapper = render.declaration;
    TestBed.configureTestingModule({
      declarations: [MockComponent(OutputComponent)],
    });
    const events: string[] = [];
    const fixture = render({
      originalChange: (event: string) => events.push(event),
      originalSave: (event: string) => events.push(event),
    });
    expect(render.declaration).toBe(wrapper);
    fixture.point.componentInstance.changed.emit('sent');
    expect(events).toEqual(['sent']);
    fixture.point.componentInstance.saved.emit('saved');
    expect(events).toEqual(['sent', 'saved']);
  });

  it('keeps the registered component input when only the source alias changes', () => {
    TestBed.configureTestingModule({
      declarations: [MockComponent(TargetComponent)],
    });
    TestBed.overrideComponent(TargetComponent, {
      set: { inputs: ['value: renamed'] },
    });

    const params = { original: 'first' };
    const fixture = MockRender(TargetComponent, params);
    const target = fixture.point.componentInstance;
    expect(isMockOf(target, TargetComponent, 'c')).toBe(true);
    expect(target.value).toBe('first');

    params.original = 'second';
    fixture.detectChanges();
    expect(target.value).toBe('second');
  });

  it('uses the registered mock selector until a delayed factory renders the real component', () => {
    const render = MockRenderFactory(TargetComponent, ['original'], {
      configureTestBed: false,
    });
    const mock = MockComponent(TargetComponent);
    TestBed.configureTestingModule({
      declarations: [mock],
    }).overrideComponent(mock, {
      set: { selector: 'renamed-mock' },
    });

    const first = render({ original: 'mock' });
    expect(first.point.nativeElement.tagName).toBe('RENAMED-MOCK');
    expect(first.point.componentInstance.value).toBe('mock');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    const second = render({ original: 'real' });
    expect(second.point.componentInstance.value).toBe('real');
    expect(
      isMockOf(second.point.componentInstance, TargetComponent, 'c'),
    ).toBe(false);
  });

  it('binds the input and output of a re-exported mock directive', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(ParentModule)],
    });
    TestBed.overrideDirective(TargetDirective, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });

    // Both wrappers need a generated selector for the same exported mock.
    MockRenderFactory(TargetDirective, [
      'original',
    ]).configureTestBed();
    const events: string[] = [];
    const fixture = MockRender(TargetDirective, {
      original: 'bound',
      originalChange: (value: string) => events.push(value),
      renamedChange: () => events.push('source'),
    });
    const target = fixture.point.componentInstance;
    expect(isMockOf(target, TargetDirective, 'd')).toBe(true);
    expect(target.value).toBe('bound');
    target.changed.emit('sent');
    expect(events).toEqual(['sent']);
  });

  it('uses the overridden directive selector only until TestBed resets', () => {
    const original = MockDirective(TargetDirective);
    TestBed.overrideDirective(TargetDirective, {
      set: { selector: '[renamedDirective]' },
    });
    const active = MockDirective(TargetDirective);
    expect(active).not.toBe(original);
    expect(MockDirective(TargetDirective)).toBe(active);

    TestBed.configureTestingModule({ declarations: [active] });
    const first = MockRender(
      '<div renamedDirective original="before"></div>',
    );
    expect(ngMocks.findInstance(first, TargetDirective).value).toBe(
      'before',
    );
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });
    const second = MockRender(
      '<div generatedOverrides original="after"></div>',
    );
    expect(ngMocks.findInstance(second, TargetDirective).value).toBe(
      'after',
    );
  });

  it('reads the aliases used to generate a mock directive and restores them after reset', () => {
    TestBed.overrideDirective(TargetDirective, {
      set: {
        inputs: ['value: renamed'],
        outputs: ['changed: renamedChange'],
      },
    });
    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });
    const first = MockRender(
      '<div generatedOverrides renamed="before"></div>',
    );
    const el = ngMocks.find(first, 'div');
    const target = ngMocks.get(el, TargetDirective);
    expect(target.value).toBe('before');
    expect(ngMocks.input<string>(el, 'renamed', undefined)).toBe(
      'before',
    );
    expect(ngMocks.output(el, 'renamedChange', undefined)).toBe(
      target.changed,
    );
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'originalChange', undefined),
    ).toBeUndefined();
    TestBed.resetTestingModule();

    // A temporary alias must not become the default for subsequent mocks.
    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });
    const second = MockRender(
      '<div generatedOverrides original="after"></div>',
    );
    const restored = ngMocks.find(second, 'div');
    expect(ngMocks.get(restored, TargetDirective).value).toBe(
      'after',
    );
    expect(ngMocks.output(restored, 'originalChange')).toBe(
      ngMocks.get(restored, TargetDirective).changed,
    );
    expect(
      ngMocks.input(restored, 'renamed', undefined),
    ).toBeUndefined();
  });

  it('uses the current aliases when an earlier component mock was cached', () => {
    const original = MockComponent(TargetComponent);
    expect(MockComponent(TargetComponent)).toBe(original);
    TestBed.overrideComponent(TargetComponent, {
      set: { inputs: ['value: renamed'] },
    });
    TestBed.configureTestingModule({
      declarations: [MockComponent(TargetComponent)],
    });

    const fixture = MockRender(
      '<target-generated-overrides renamed="bound"></target-generated-overrides>',
    );
    const el = ngMocks.find(fixture, TargetComponent);
    expect(ngMocks.get(el, TargetComponent).value).toBe('bound');
    expect(ngMocks.input<string>(el, 'renamed')).toBe('bound');
    expect(ngMocks.input(el, 'original', undefined)).toBeUndefined();
  });

  it('updates the declaring module and reuses unrelated mocks', () => {
    const parent = MockModule(ParentModule);
    const original = MockModule(TargetModule);
    const unrelated = MockComponent(TargetComponent);
    TestBed.overrideDirective(TargetDirective, {
      set: { inputs: ['value: renamed'] },
    });

    const active = MockModule(TargetModule);
    const activeParent = MockModule(ParentModule);
    expect(activeParent).not.toBe(parent);
    expect(active).not.toBe(original);
    expect(MockModule(TargetModule)).toBe(active);
    TestBed.configureTestingModule({ imports: [activeParent] });
    const first = MockRender(
      '<div generatedOverrides renamed="before"></div>',
    );
    expect(
      ngMocks.get(ngMocks.find(first, 'div'), TargetDirective).value,
    ).toBe('before');
    TestBed.resetTestingModule();

    expect(MockComponent(TargetComponent)).toBe(unrelated);
    TestBed.configureTestingModule({
      imports: [MockModule(ParentModule)],
    });
    const second = MockRender(
      '<div generatedOverrides original="after"></div>',
    );
    expect(
      ngMocks.get(ngMocks.find(second, 'div'), TargetDirective).value,
    ).toBe('after');
  });

  it('rebuilds a cached builder only for an affected declaration', () => {
    const builder = MockBuilder().mock(TargetModule);
    const original = builder.build().imports![0];
    TestBed.overrideComponent(TargetComponent, {
      set: { inputs: [] },
    });
    expect(builder.build().imports![0]).toBe(original);
    TestBed.overrideDirective(TargetDirective, {
      set: { inputs: ['value: renamed'] },
    });

    const active = builder.build();
    expect(active.imports![0]).not.toBe(original);
    expect(builder.build().imports![0]).toBe(active.imports![0]);
    TestBed.configureTestingModule(active);
    const fixture = MockRender(
      '<div generatedOverrides renamed="bound"></div>',
    );
    expect(
      ngMocks.get(ngMocks.find(fixture, 'div'), TargetDirective)
        .value,
    ).toBe('bound');
  });

  it('finds a template by an input added only to the generated directive', () => {
    const mock = MockDirective(TargetDirective);
    TestBed.configureTestingModule({
      declarations: [mock],
    }).overrideDirective(mock, {
      add: { inputs: ['extra: renamed'] },
    });
    const fixture = MockRender(
      '<ng-template generatedOverrides renamed="bound"></ng-template>',
    );
    const node = ngMocks.reveal(fixture, ['renamed']);
    expect(node.injector.get(TargetDirective).extra).toBe('bound');

    // The original directive does not declare the added alias.
    expect(ngMocks.revealAll(fixture, ['renamed', 'bound'])).toEqual([
      node,
    ]);
    expect(
      ngMocks.findTemplateRefs(fixture, ['renamed', 'bound']).length,
    ).toBe(1);
    expect(
      ngMocks.findTemplateRefs(fixture, ['renamed', undefined]),
    ).toEqual([]);
  });

  it('matches the bindings Angular retains on the generated declaration', () => {
    const mock = MockDirective(TargetDirective);
    TestBed.configureTestingModule({
      declarations: [mock],
    }).overrideDirective(mock, {
      set: { inputs: [], outputs: [] },
    });

    // The source declares class arrays. The mock uses property decorators.
    const events: string[] = [];
    const fixture = MockRender(
      '<div generatedOverrides original="bound" (originalChange)="record($event)"></div>',
      { record: (value: string) => events.push(value) },
    );
    const el = ngMocks.find(fixture, 'div');
    const target = ngMocks.get(el, TargetDirective);
    expect(ngMocks.input<string>(el, 'original', undefined)).toBe(
      target.value,
    );
    target.changed.emit('changed');
    expect(ngMocks.output(el, 'originalChange', undefined)).toBe(
      events.length > 0 ? target.changed : undefined,
    );
  });
});
