import {
  Component,
  Directive,
  EventEmitter,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockComponent,
  MockDirective,
  MockModule,
  MockRender,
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
