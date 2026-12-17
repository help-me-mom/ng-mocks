import {
  ChangeDetectionStrategy,
  Component,
  Input,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'target-mock-render-factory-copied-setters-zoneless',
  standalone: false,
  template: '{{ value }}',
})
class TargetComponent {
  @Input() public value?: string;
}

describe('mock-render-factory:copied-setters-zoneless', () => {
  // Some included runners load Zone.js, so explicit zoneless setup emits NG0914.
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
      providers: [provideZonelessChangeDetection()],
    });
  });

  it('retrieves a copied wrapper setter installed on a live input', async () => {
    const source = MockRenderFactory('', []);
    const render = MockRenderFactory(TargetComponent, ['value']);
    source.configureTestBed();
    render.configureTestBed();
    const params = { value: 'initial' };
    const wrapper = source(params).componentInstance;
    const setter = Object.getOwnPropertyDescriptor(
      wrapper,
      'value',
    )!.set!;
    const target = { value: 'target' };
    const fixture = render(target);
    ngMocks.stub(target, wrapper);
    await fixture.whenStable();

    const copy = ngMocks.stub({ value: '' }, target);
    expect(ngMocks.stub(target, 'value', 'set')).toBe(setter);
    expect(ngMocks.stub(copy, 'value', 'set')).toBe(setter);
    copy.value = 'updated';
    await fixture.whenStable();
    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps the original setter visible on successive copies over sealed parameters', async () => {
    const source = MockRenderFactory('', []);
    const render = MockRenderFactory(TargetComponent, ['value']);
    source.configureTestBed();
    render.configureTestBed();
    const params = Object.seal({ value: 'initial' });
    const wrapper = source(params).componentInstance;
    const setter = Object.getOwnPropertyDescriptor(
      wrapper,
      'value',
    )!.set!;
    const target = ngMocks.stub({ value: '' }, wrapper);
    const fixture = render(target);
    await fixture.whenStable();

    // Copies need the scheduler for writes while exposing the original setter for stubbing.
    const copy = ngMocks.stub({ value: '' }, target);
    const next = ngMocks.stub({ value: '' }, copy);
    expect(ngMocks.stub(copy, 'value', 'set')).toBe(setter);
    expect(ngMocks.stub(next, 'value', 'set')).toBe(setter);
    next.value = 'updated';
    await fixture.whenStable();
    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps an inherited proxy setter and its notifications when adding a getter', async () => {
    const source = MockRenderFactory('', []);
    const render = MockRenderFactory(TargetComponent, ['value']);
    source.configureTestBed();
    render.configureTestBed();
    const params = Object.seal({ value: 'initial' });
    const wrapper = source(params).componentInstance;
    const setter = Object.getOwnPropertyDescriptor(
      wrapper,
      'value',
    )!.set!;
    const target = ngMocks.stub({ value: '' }, wrapper);
    const fixture = render(target);
    await fixture.whenStable();
    const child: typeof target = Object.create(target);

    ngMocks.stub(child, 'value', 'get');
    expect(ngMocks.stub(child, 'value', 'set')).toBe(setter);
    child.value = 'updated';
    await fixture.whenStable();
    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('isolates a generated accessor copied from a rendered child of rendered parameters', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: '' };
    ngMocks.stub(source, 'value', 'get');
    ngMocks.stub(source, 'value', 'set');
    source.value = 'initial';
    const first = render(source);
    const child: typeof source = Object.create(source);
    const second = render(child);
    await second.whenStable();

    const copy = ngMocks.stub({ value: '' }, child);
    copy.value = 'local';
    expect(copy.value).toBe('local');
    expect(source.value).toBe('initial');
    expect(child.value).toBe('initial');
    source.value = 'updated';
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('calls an inherited parameter setter on the child through the wrapper', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = {
      stored: 'parent',
      get value() {
        return this.stored;
      },
      set value(next: string) {
        this.stored = next;
      },
    };
    const first = render(parent);
    const child: typeof parent = Object.create(parent);
    child.stored = 'child';
    const second = render(child);
    await second.whenStable();

    second.componentInstance.value = 'updated';
    await second.whenStable();
    expect(parent.stored).toBe('parent');
    expect(child.stored).toBe('updated');
    expect(ngMocks.formatText(first)).toBe('parent');
    expect(ngMocks.formatText(second)).toBe('updated');

    first.destroy();
    child.value = 'direct';
    await second.whenStable();
    expect(parent.stored).toBe('parent');
    expect(ngMocks.formatText(second)).toBe('direct');
  });

  it('follows a replacement getter when the child was rendered first', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = {
      stored: 'parent',
      get value() {
        return this.stored;
      },
      set value(next: string) {
        this.stored = next;
      },
    };
    const child: typeof parent = Object.create(parent);
    child.stored = 'child';
    const first = render(child);
    const second = render(parent);
    await second.whenStable();

    // The child must use the new getter with its own stored value.
    ngMocks.stubMember(
      parent,
      'value',
      function (this: typeof parent) {
        return 'new-' + this.stored;
      },
      'get',
    );
    await first.whenStable();
    expect(child.value).toBe('new-child');
    expect(ngMocks.formatText(first)).toBe('new-child');
    expect(ngMocks.formatText(second)).toBe('new-parent');

    first.componentInstance.value = 'local';
    await first.whenStable();
    expect(parent.stored).toBe('parent');
    expect(child.stored).toBe('local');
    expect(ngMocks.formatText(first)).toBe('new-local');
  });

  it('shadows an inherited writable parameter on the first child assignment', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = { value: 'initial' };
    const first = render(parent);
    const child: typeof parent = Object.create(parent);
    const second = render(child);
    await second.whenStable();

    // The child reads the prototype until it writes its own value.
    parent.value = 'parent';
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('parent');

    child.value = 'child';
    await second.whenStable();
    expect(parent.value).toBe('parent');
    expect(ngMocks.formatText(first)).toBe('parent');
    expect(ngMocks.formatText(second)).toBe('child');

    parent.value = 'updated';
    await second.whenStable();
    expect(child.value).toBe('child');
    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('child');
  });

  it('keeps reading the parent when the child was rendered first', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = { value: 'initial' };
    const child: typeof parent = Object.create(parent);
    const first = render(child);
    const second = render(parent);
    await second.whenStable();

    parent.value = 'updated';
    await first.whenStable();
    expect(child.value).toBe('updated');
    expect(ngMocks.formatText(first)).toBe('updated');

    child.value = 'local';
    await first.whenStable();
    expect(ngMocks.formatText(first)).toBe('local');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('reads a sealed parent field until the first child write', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = Object.seal({ value: 'initial' });
    const child: typeof parent = Object.create(parent);
    const fixture = render(child);
    await fixture.whenStable();

    // A direct write to the sealed field needs explicit change detection.
    parent.value = 'updated';
    fixture.detectChanges();
    expect(child.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');

    child.value = 'local';
    await fixture.whenStable();
    expect(parent.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('local');

    parent.value = 'later';
    fixture.detectChanges();
    expect(child.value).toBe('local');
    expect(ngMocks.formatText(fixture)).toBe('local');
  });

  it('schedules the child on wrapper writes to a sealed parent until the child writes', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = Object.seal({ value: 'initial' });
    const child: typeof parent = Object.create(parent);
    const first = render(parent);
    const second = render(child);
    await second.whenStable();

    // The wrapper can notify both fixtures even though the field is sealed.
    const detector = second.changeDetectorRef;
    const mark = detector.markForCheck.bind(detector);
    let checks = 0;
    ngMocks.stubMember(detector, 'markForCheck', () => {
      checks += 1;
      mark();
    });
    first.componentInstance.value = 'updated';
    expect(checks).toBe(1);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('updated');

    child.value = 'local';
    await second.whenStable();
    checks = 0;
    first.componentInstance.value = 'later';
    expect(checks).toBe(0);
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('later');
    expect(ngMocks.formatText(second)).toBe('local');
  });

  it('schedules a child that reads a sealed parent accessor', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = Object.seal({
      stored: 'initial',
      get value() {
        return this.stored;
      },
      set value(next: string) {
        this.stored = next;
      },
    });
    const child: typeof parent = Object.create(parent);
    const first = render(parent);
    const second = render(child);
    await second.whenStable();

    // The getter still reads the parent's storage until the child writes.
    first.componentInstance.value = 'updated';
    await second.whenStable();
    expect(child.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');

    child.value = 'local';
    await second.whenStable();
    expect(parent.stored).toBe('updated');
    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('local');
  });

  it('keeps a copied getter live after the first child write over a sealed field', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const parent = Object.seal({ value: 'parent' });
    const child: typeof parent = Object.create(parent);
    const first = render(source);
    const fixture = render(child);
    const getter = Object.getOwnPropertyDescriptor(
      source,
      'value',
    )!.get!;
    ngMocks.stubMember(child, 'value', getter, 'get');
    first.destroy();
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('source');

    // The original setter stops following the parent. The getter still reads the source.
    child.value = 'local';
    await fixture.whenStable();
    expect(parent.value).toBe('parent');
    expect(child.value).toBe('source');

    source.value = 'updated';
    await fixture.whenStable();
    expect(child.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps reading a sealed field when the intermediate prototype renders later', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const base = Object.seal({ value: 'initial' });
    const parent: typeof base = Object.create(base);
    const child: typeof parent = Object.create(parent);
    const first = render(child);
    const second = render(parent);
    await second.whenStable();

    // Rendering the parent must preserve the value inherited by the child.
    expect(child.value).toBe('initial');
    first.detectChanges();
    expect(ngMocks.formatText(first)).toBe('initial');

    parent.value = 'updated';
    await first.whenStable();
    expect(base.value).toBe('initial');
    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('keeps a wrapper stub local when a frozen child inherits a scheduled field', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = { value: 'parent' };
    const first = render(parent);
    const child: typeof parent = Object.freeze(Object.create(parent));
    const second = render(child);
    await second.whenStable();

    ngMocks.stub(second.componentInstance, { value: 'local' });
    await second.whenStable();
    expect(child.value).toBe('parent');
    expect(ngMocks.formatText(first)).toBe('parent');
    expect(ngMocks.formatText(second)).toBe('local');
  });

  it('keeps a copied setter on its source when the child also inherits the original field', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = { value: 'initial' };
    const first = render(parent);
    const child: typeof parent & { alias: string } =
      Object.create(parent);
    const binding = Object.getOwnPropertyDescriptor(parent, 'value')!;
    ngMocks.stubMember(child, 'alias', binding.get!, 'get');
    ngMocks.stubMember(child, 'alias', binding.set!, 'set');
    const second = render(child);
    await second.whenStable();

    // The copied pair still reads and writes the parent's field.
    child.alias = 'shared';
    await second.whenStable();
    expect(child.alias).toBe('shared');
    expect(parent.value).toBe('shared');
    expect(ngMocks.formatText(first)).toBe('shared');
    expect(ngMocks.formatText(second)).toBe('shared');

    child.value = 'local';
    await second.whenStable();
    expect(child.alias).toBe('shared');
    expect(ngMocks.formatText(first)).toBe('shared');
    expect(ngMocks.formatText(second)).toBe('local');
  });

  it('retrieves a scheduled user setter copied under another name on a child', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = {
      stored: 'parent',
      get value() {
        return this.stored;
      },
      set value(next: string) {
        this.stored = next;
      },
    };
    const fixture = render(parent);
    await fixture.whenStable();
    const child: typeof parent & { alias: string } =
      Object.create(parent);
    child.stored = 'child';
    const setter = Object.getOwnPropertyDescriptor(
      parent,
      'value',
    )!.set!;
    ngMocks.stubMember(child, 'alias', setter, 'set');

    // Retrieving the supplied setter must keep writes connected to the parent.
    expect(ngMocks.stub(child, 'alias', 'set')).toBe(setter);
    child.alias = 'updated';
    await fixture.whenStable();
    expect(parent.value).toBe('updated');
    expect(child.stored).toBe('child');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('creates a writable field when the child assigns a value before rendering', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = { value: 'parent' };
    const first = render(parent);
    const child: typeof parent = Object.create(parent);

    child.value = 'child';
    expect(Object.getOwnPropertyDescriptor(child, 'value')).toEqual({
      configurable: true,
      enumerable: true,
      value: 'child',
      writable: true,
    });

    const second = render(child);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('child');
    child.value = 'updated';
    await second.whenStable();
    expect(parent.value).toBe('parent');
    expect(ngMocks.formatText(first)).toBe('parent');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('updates inherited bindings when the rendered prototype gets a new getter', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const first = render({ value: 'initial' });
    const parent = first.componentInstance;
    const child: typeof parent = Object.create(parent);
    const second = render(child);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('initial');

    // The child still inherits this binding when the prototype starts reading a local value.
    ngMocks.stubMember(parent, 'value', () => 'changed', 'get');
    await second.whenStable();
    expect(child.value).toBe('changed');
    expect(ngMocks.formatText(first)).toBe('changed');
    expect(ngMocks.formatText(second)).toBe('changed');
  });

  it('keeps the original getter live when the child gains its own setter', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const params = { value: 'initial' };
    const first = render(params);
    const parent = first.componentInstance;
    const child: typeof parent = Object.create(parent);
    const second = render(child);
    const replacement = render({ value: 'replacement' });
    await second.whenStable();

    // Installing a setter gives the child its own copy of the original getter.
    ngMocks.stubMember(child, 'value', () => undefined, 'set');
    ngMocks.stub(parent, replacement.componentInstance);
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('replacement');
    expect(ngMocks.formatText(second)).toBe('initial');

    params.value = 'updated';
    await second.whenStable();
    expect(child.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('keeps the copied data getter subscribed when a child replaces only the setter', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'initial' };
    render(source);
    const parent = ngMocks.stub({ value: '' }, source);
    const first = render(parent);
    const child: typeof parent = Object.create(parent);
    const second = render(child);
    const replacement = { value: 'replacement' };
    render(replacement);
    await second.whenStable();

    ngMocks.stubMember(child, 'value', () => undefined, 'set');
    ngMocks.stub(parent, replacement);
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('replacement');
    expect(ngMocks.formatText(second)).toBe('initial');

    source.value = 'updated';
    await second.whenStable();
    expect(child.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('uses the copied setter identity even when a prototype has the same scheduler', async () => {
    const source = MockRenderFactory('', []);
    const render = MockRenderFactory(TargetComponent, ['value']);
    source.configureTestBed();
    render.configureTestBed();
    const params = Object.seal({ value: 'initial' });
    const wrapper = source(params).componentInstance;
    const setter = Object.getOwnPropertyDescriptor(
      wrapper,
      'value',
    )!.set!;
    const target = ngMocks.stub({ value: '' }, wrapper);
    const fixture = render(target);
    await fixture.whenStable();
    const scheduled = Object.getOwnPropertyDescriptor(
      target,
      'value',
    )!.set!;
    const prototype = { value: '' };
    ngMocks.stubMember(prototype, 'value', scheduled, 'set');

    const child: typeof prototype = Object.create(prototype);
    ngMocks.stub(child, target);
    expect(ngMocks.stub(child, 'value', 'set')).toBe(setter);
    child.value = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('preserves a scheduled setter supplied on a callable replacement', async () => {
    const params = Object.seal({ value: 'initial' });
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const scheduled = Object.getOwnPropertyDescriptor(
      fixture.componentInstance,
      'value',
    )!.set!;
    const source = Object.assign(() => 'source', { value: 'source' });
    const replacement = Object.assign(() => 'replacement', {
      value: '',
    });
    ngMocks.stubMember(replacement, 'value', scheduled, 'set');

    const copy = ngMocks.stub(source, replacement);
    expect(copy()).toBe('replacement');
    expect(ngMocks.stub(copy, 'value', 'set')).toBe(scheduled);
    copy.value = 'updated';
    await fixture.whenStable();
    expect(source.value).toBe('source');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('preserves an inherited scheduled setter supplied on a prototype', async () => {
    const params = Object.seal({ value: 'initial' });
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const scheduled = Object.getOwnPropertyDescriptor(
      fixture.componentInstance,
      'value',
    )!.set!;
    const prototype = { value: '' };
    ngMocks.stubMember(prototype, 'value', scheduled, 'set');
    const inherited: typeof prototype = Object.create(prototype);

    const copy = ngMocks.stub({ value: '' }, inherited);
    expect(ngMocks.stub(copy, 'value', 'set')).toBe(scheduled);
    copy.value = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps an explicitly borrowed user setter scheduled on a copy', async () => {
    let current = 'initial';
    const params = {
      get value() {
        return current;
      },
      set value(next: string) {
        current = next;
      },
    };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const scheduled = Object.getOwnPropertyDescriptor(
      params,
      'value',
    )!.set!;
    const target = { value: '' };
    ngMocks.stubMember(target, 'value', scheduled, 'set');

    const copy = ngMocks.stub({ value: '' }, target);
    expect(ngMocks.stub(copy, 'value', 'set')).toBe(scheduled);
    copy.value = 'updated';
    await fixture.whenStable();
    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps an explicitly borrowed user setter when adding a getter', async () => {
    let current = 'initial';
    const params = {
      get value() {
        return current;
      },
      set value(next: string) {
        current = next;
      },
    };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const scheduled = Object.getOwnPropertyDescriptor(
      params,
      'value',
    )!.set!;
    const target = { value: '' };
    ngMocks.stubMember(target, 'value', scheduled, 'set');

    ngMocks.stub(target, 'value', 'get');
    expect(ngMocks.stub(target, 'value', 'set')).toBe(scheduled);
    target.value = 'updated';
    await fixture.whenStable();
    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('preserves a borrowed user setter when adding a getter on a child', async () => {
    let current = 'initial';
    const params = {
      get value() {
        return current;
      },
      set value(next: string) {
        current = next;
      },
    };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const scheduled = Object.getOwnPropertyDescriptor(
      params,
      'value',
    )!.set!;
    const prototype = { value: '' };
    ngMocks.stubMember(prototype, 'value', scheduled, 'set');
    const child: typeof prototype = Object.create(prototype);

    ngMocks.stub(child, 'value', 'get');
    expect(ngMocks.stub(child, 'value', 'set')).toBe(scheduled);
    // The child owns its accessor pair now. Changing the prototype must leave it intact.
    ngMocks.stubMember(prototype, 'value', () => undefined, 'set');
    expect(ngMocks.stub(child, 'value', 'set')).toBe(scheduled);
    child.value = 'updated';
    await fixture.whenStable();
    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('isolates a borrowed scheduled setter when its new owner gains a getter', async () => {
    const source = { value: '' };
    ngMocks.stub(source, 'value', 'get');
    const setter = ngMocks.stub(source, 'value', 'set');
    source.value = 'initial';
    const fixture = MockRender(TargetComponent, source);
    await fixture.whenStable();
    const scheduled = Object.getOwnPropertyDescriptor(
      source,
      'value',
    )!.set!;
    const target = { value: '' };
    ngMocks.stubMember(target, 'value', scheduled, 'set');
    expect(ngMocks.stub(target, 'value', 'set')).toBe(scheduled);

    // Pairing a getter on the target must leave the source setter connected to its own getter.
    ngMocks.stub(target, 'value', 'get');
    target.value = 'local';
    expect(target.value).toBe('local');
    expect(source.value).toBe('initial');
    source.value = 'updated';
    await fixture.whenStable();
    expect(target.value).toBe('local');
    expect(source.value).toBe('updated');
    expect(ngMocks.stub(source, 'value', 'set')).toBe(setter);
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps a scheduled setter reinstalled on its owner when adding a getter', async () => {
    const params = { value: '' };
    ngMocks.stub(params, 'value', 'set');
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const scheduled = Object.getOwnPropertyDescriptor(
      params,
      'value',
    )!.set!;

    ngMocks.stubMember(params, 'value', scheduled, 'set');
    ngMocks.stub(params, 'value', 'get');
    params.value = 'updated';
    await fixture.whenStable();
    expect(ngMocks.stub(params, 'value', 'set')).toBe(scheduled);
    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('replays the original proxy and an explicitly supplied scheduled setter on sibling mocks', async () => {
    @Component({
      selector: 'child-accessor',
      standalone: false,
      template: '',
    })
    class Child {
      public value = '';
      public explicit = '';
    }

    const mock = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [mock],
      providers: [{ provide: Child, useClass: mock }],
    });
    const source = MockRenderFactory('', []);
    const render = MockRenderFactory(TargetComponent, ['value']);
    const parent = MockRenderFactory(
      '<child-accessor></child-accessor><child-accessor></child-accessor>',
    );
    source.configureTestBed();
    render.configureTestBed();
    parent.configureTestBed();
    const params = Object.seal({ value: 'initial' });
    const wrapper = source(params).componentInstance;
    const setter = Object.getOwnPropertyDescriptor(
      wrapper,
      'value',
    )!.set!;
    const seed = ngMocks.get(Child);
    ngMocks.stub(seed, wrapper);
    const fixture = render(seed);
    await fixture.whenStable();

    // Both fields write through the scheduler. Only the second setter was supplied explicitly.
    const scheduled = Object.getOwnPropertyDescriptor(
      seed,
      'value',
    )!.set!;
    ngMocks.stubMember(seed, 'explicit', scheduled, 'set');
    const children = ngMocks.findAll(parent(), Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first).not.toBe(seed);
    expect(second).not.toBe(first);
    expect(ngMocks.stub(first, 'value', 'set')).toBe(setter);
    expect(ngMocks.stub(second, 'explicit', 'set')).toBe(scheduled);
    first.value = 'updated';
    await fixture.whenStable();
    expect(seed.value).toBe('updated');
    expect(second.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });
});
