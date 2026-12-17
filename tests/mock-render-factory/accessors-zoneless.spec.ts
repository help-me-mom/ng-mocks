import {
  ChangeDetectionStrategy,
  Component,
  Input,
  provideZonelessChangeDetection,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'target-mock-render-factory-accessors-zoneless',
  standalone: false,
  template: '{{ value }}',
})
class TargetComponent {
  @Input() public value?: string;
}

describe('mock-render-factory:accessors-zoneless', () => {
  // Some included runners load Zone.js, so explicit zoneless setup emits NG0914.
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
      providers: [provideZonelessChangeDetection()],
    });
  });

  it('observes a read-only parameter made writable without rendering again', async () => {
    const params = { value: 'initial' };
    Object.defineProperty(params, 'value', { writable: false });
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();

    ngMocks.stubMember(params, 'value', 'first');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('first');

    params.value = 'second';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('keeps an active fixture listening after copying another scheduled binding', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const target = { value: 'target' };
    const first = factory(source);
    const second = factory(target);
    await second.whenStable();

    // Both fixtures already have listeners when their parameters start sharing a value.
    ngMocks.stub(target, source);
    first.destroy();
    await second.whenStable();
    source.value = 'updated';
    await second.whenStable();
    expect(target.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');

    target.value = 'shared';
    await second.whenStable();
    expect(source.value).toBe('shared');
    expect(ngMocks.formatText(second)).toBe('shared');

    let checks = 0;
    ngMocks.stubMember(
      second.changeDetectorRef,
      'markForCheck',
      () => {
        checks += 1;
      },
    );
    second.destroy();
    source.value = 'after destruction';
    expect(checks).toBe(0);
  });

  it('keeps a copied binding live after stubbing only the wrapper setter', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const target = { value: 'target' };
    factory(source);
    const fixture = factory(target);
    ngMocks.stub(target, source);
    await fixture.whenStable();

    // The setter intercepts writes, but the wrapper getter still reads the copy.
    ngMocks.stub(fixture.componentInstance, 'value', 'set');
    fixture.componentInstance.value = 'ignored';
    await fixture.whenStable();
    expect(source.value).toBe('source');
    expect(ngMocks.formatText(fixture)).toBe('source');

    source.value = 'updated';
    await fixture.whenStable();
    expect(fixture.componentInstance.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps another fixture subscribed when one wrapper gets a local getter', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    factory(source);
    const target = ngMocks.stub({ value: 'target' }, source);
    const first = factory(target);
    const second = factory(target);
    await second.whenStable();

    ngMocks.stubMember(
      first.componentInstance,
      'value',
      () => 'local',
      'get',
    );
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('local');
    expect(ngMocks.formatText(second)).toBe('source');

    source.value = 'updated';
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('local');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('keeps both target fixtures on the latest copied binding', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const replacement = { value: 'replacement' };
    const target = { value: 'target' };
    factory(source);
    factory(replacement);
    const first = factory(target);
    ngMocks.stub(target, source);
    await first.whenStable();
    expect(ngMocks.formatText(first)).toBe('source');
    // A second fixture observes the copied setter while the first fixture is still live.
    const second = factory(target);
    await second.whenStable();
    ngMocks.stub(target, replacement);
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('replacement');
    expect(ngMocks.formatText(second)).toBe('replacement');

    const detector = first.changeDetectorRef;
    const mark = detector.markForCheck.bind(detector);
    let checks = 0;
    ngMocks.stubMember(detector, 'markForCheck', () => {
      checks += 1;
      mark();
    });
    source.value = 'detached';
    expect(checks).toBe(0);

    first.componentInstance.value = 'updated';
    expect(checks).toBe(1);
    await second.whenStable();
    expect(replacement.value).toBe('updated');
    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('keeps a copied binding live when another fixture uses the wrapper', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const target = { value: 'target' };
    factory(source);
    const first = factory(target);
    ngMocks.stub(target, source);
    await first.whenStable();

    const second = factory(first.componentInstance);
    await second.whenStable();
    source.value = 'shared';
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('shared');
    expect(ngMocks.formatText(second)).toBe('shared');
  });

  it('updates a live copy through an intermediate wrapper', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const middle = { value: 'middle' };
    const target = { value: 'target' };
    factory(source);
    const wrapper = factory(middle);
    const fixture = factory(target);
    ngMocks.stub(middle, source);
    ngMocks.stub(target, wrapper.componentInstance);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('source');

    source.value = 'first';
    await fixture.whenStable();
    expect(ngMocks.formatText(wrapper)).toBe('first');
    expect(ngMocks.formatText(fixture)).toBe('first');

    // The target still reads through the wrapper after its fixture is gone.
    wrapper.destroy();
    source.value = 'second';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('preserves the other fixture when one wrapper receives a separate binding', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const other = { value: 'other' };
    factory(source);
    factory(other);
    const target = ngMocks.stub({ value: 'target' }, source);
    const first = factory(target);
    const second = factory(target);
    ngMocks.stub(first.componentInstance, other);
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('other');
    expect(ngMocks.formatText(second)).toBe('source');

    source.value = 'updated';
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('updated');
    other.value = 'separate';
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('separate');
  });

  it('updates both readers when a replacement setter changes their shared value', async () => {
    let current = 'initial';
    const params: { value: string } = {
      get value() {
        return current;
      },
    };
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    const second = factory(params);
    await second.whenStable();

    ngMocks.stubMember(
      first.componentInstance,
      'value',
      next => {
        current = `local:${next}`;
      },
      'set',
    );
    first.componentInstance.value = 'updated';
    await second.whenStable();

    expect(ngMocks.formatText(first)).toBe('local:updated');
    expect(ngMocks.formatText(second)).toBe('local:updated');
  });

  it('updates a sibling when a nested wrapper writes through its own setter', async () => {
    let current = 'initial';
    const params: { value: string } = {
      get value() {
        return current;
      },
    };
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    const nested = factory(first.componentInstance);
    const sibling = factory(params);
    await sibling.whenStable();

    ngMocks.stubMember(
      nested.componentInstance,
      'value',
      next => {
        current = next;
      },
      'set',
    );
    nested.componentInstance.value = 'updated';
    await sibling.whenStable();
    expect(ngMocks.formatText(sibling)).toBe('updated');
    expect(ngMocks.formatText(nested)).toBe('updated');
  });

  it('starts observing a parameter copied through an unscheduled wrapper', async () => {
    const source = MockRenderFactory('', [], {
      configureTestBed: false,
    });
    const render = MockRenderFactory(TargetComponent, ['value'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    render.configureTestBed();
    const params = { value: 'initial' };
    const wrapper = source(params);
    const target = { value: 'target' };
    const fixture = render(target);

    // The source template never subscribed to value. The rendered copy now needs it.
    ngMocks.stub(target, wrapper.componentInstance);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');
    params.value = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
    target.value = 'through the copy';
    await fixture.whenStable();
    expect(params.value).toBe('through the copy');
    expect(ngMocks.formatText(fixture)).toBe('through the copy');
  });

  it('observes an unscheduled wrapper getter copied into a live input', async () => {
    const source = MockRenderFactory('', [], {
      configureTestBed: false,
    });
    const render = MockRenderFactory(TargetComponent, ['value'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    render.configureTestBed();
    const params = { value: 'initial' };
    const wrapper = source(params);
    const target = { value: 'target' };
    const fixture = render(target);
    const getter = Object.getOwnPropertyDescriptor(
      wrapper.componentInstance,
      'value',
    )!.get!;
    const setter = Object.getOwnPropertyDescriptor(
      target,
      'value',
    )!.set;

    // The setter stays on the target. Only the getter reaches the unobserved parameter.
    ngMocks.stubMember(target, 'value', getter, 'get');
    wrapper.destroy();
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');
    expect(
      Object.getOwnPropertyDescriptor(target, 'value')!.set,
    ).toBe(setter);

    params.value = 'updated';
    await fixture.whenStable();
    expect(target.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('observes an unscheduled wrapper getter copied between renders', async () => {
    const source = MockRenderFactory('', [], {
      configureTestBed: false,
    });
    const render = MockRenderFactory(TargetComponent, ['value'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    render.configureTestBed();
    const params = { value: 'initial' };
    const wrapper = source(params);
    const target = { value: 'target' };
    render(target).destroy();
    const getter = Object.getOwnPropertyDescriptor(
      wrapper.componentInstance,
      'value',
    )!.get!;

    // The target retains a scheduled setter, but its next fixture reads from params.
    ngMocks.stubMember(target, 'value', getter, 'get');
    const fixture = render(target);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params.value = 'updated';
    await fixture.whenStable();
    expect(target.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('resumes observing the original parameters after restoring a wrapper getter', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const target = { value: 'target' };
    const first = factory(source);
    const fixture = factory(target);
    const wrapper = fixture.componentInstance;
    const original = Object.getOwnPropertyDescriptor(
      wrapper,
      'value',
    )!.get!;
    const replacement = Object.getOwnPropertyDescriptor(
      first.componentInstance,
      'value',
    )!.get!;

    ngMocks.stubMember(wrapper, 'value', replacement, 'get');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('source');
    ngMocks.stubMember(wrapper, 'value', original, 'get');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('target');

    // The setter never changed. Only the original parameters should schedule the view now.
    const detector = fixture.changeDetectorRef;
    const mark = detector.markForCheck.bind(detector);
    let checks = 0;
    ngMocks.stubMember(detector, 'markForCheck', () => {
      checks += 1;
      mark();
    });
    source.value = 'detached';
    expect(checks).toBe(0);
    await fixture.whenStable();
    target.value = 'updated';
    expect(checks).toBe(1);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps a copied wrapper getter live after its original wrapper changes', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const replacement = { value: 'replacement' };
    const target = { value: 'target' };
    const first = factory(source);
    factory(replacement);
    const fixture = factory(target);
    const getter = Object.getOwnPropertyDescriptor(
      first.componentInstance,
      'value',
    )!.get!;
    ngMocks.stubMember(target, 'value', getter, 'get');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('source');

    // The copied getter still reads source even after the first wrapper stops using it.
    ngMocks.stub(first.componentInstance, replacement);
    await fixture.whenStable();
    expect(ngMocks.formatText(first)).toBe('replacement');
    expect(ngMocks.formatText(fixture)).toBe('source');
    source.value = 'updated';
    await fixture.whenStable();
    expect(target.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps nested wrappers subscribed to the intermediate binding', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory({ value: 'initial' });
    const second = factory(first.componentInstance);
    const third = factory(second.componentInstance);
    const replacement = { value: 'replacement' };
    factory(replacement);
    await third.whenStable();
    expect(ngMocks.formatText(third)).toBe('initial');

    // Rendering the third fixture must preserve the second wrapper's link to the first.
    ngMocks.stub(first.componentInstance, replacement);
    await third.whenStable();
    expect(ngMocks.formatText(first)).toBe('replacement');
    expect(ngMocks.formatText(second)).toBe('replacement');
    expect(ngMocks.formatText(third)).toBe('replacement');
  });

  it('resubscribes to a nested binding after both wrappers are destroyed', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory({ value: 'initial' });
    const second = factory(first.componentInstance);
    first.destroy();
    second.destroy();

    // Both subscriptions were detached before the new fixture started reading through them.
    const third = factory(second.componentInstance);
    const replacement = { value: 'replacement' };
    factory(replacement);
    await third.whenStable();
    expect(ngMocks.formatText(third)).toBe('initial');

    ngMocks.stub(first.componentInstance, replacement);
    await third.whenStable();
    expect(second.componentInstance.value).toBe('replacement');
    expect(ngMocks.formatText(third)).toBe('replacement');
  });

  it('observes changes to an unscheduled intermediate wrapper', async () => {
    const source = MockRenderFactory('', [], {
      configureTestBed: false,
    });
    const render = MockRenderFactory(TargetComponent, ['value'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    render.configureTestBed();
    const first = source({ value: 'initial' });
    // Expose the field to the next empty template without scheduling either wrapper.
    Object.defineProperty(first.componentInstance, 'value', {
      enumerable: true,
    });
    const second = source(first.componentInstance);
    const fixture = render(second.componentInstance);
    const replacement = { value: 'replacement' };
    render(replacement);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    ngMocks.stub(first.componentInstance, replacement);
    await fixture.whenStable();
    expect(second.componentInstance.value).toBe('replacement');
    expect(ngMocks.formatText(fixture)).toBe('replacement');
  });

  it('retrieves an explicit wrapper setter after scheduling its new owner', async () => {
    const source = MockRenderFactory('', []);
    const render = MockRenderFactory(TargetComponent, ['value']);
    source.configureTestBed();
    render.configureTestBed();
    const params = { text: 'initial' };
    const wrapper = source(params).componentInstance;
    const pair = Object.getOwnPropertyDescriptor(wrapper, 'text')!;
    const target = { value: 'target' };
    ngMocks.stubMember(target, 'value', pair.get!, 'get');
    ngMocks.stubMember(target, 'value', pair.set!, 'set');
    expect(ngMocks.stub(target, 'value', 'set')).toBe(pair.set);

    // Looking up the explicit setter must leave the scheduled write intact.
    const fixture = render(target);
    await fixture.whenStable();
    expect(ngMocks.stub(target, 'value', 'set')).toBe(pair.set);
    target.value = 'updated';
    await fixture.whenStable();
    expect(params.text).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps the scheduler when copying an explicit setter over sealed parameters', async () => {
    const source = MockRenderFactory('', []);
    const render = MockRenderFactory(TargetComponent, ['value']);
    source.configureTestBed();
    render.configureTestBed();
    const params = Object.seal({ text: 'initial' });
    const wrapper = source(params).componentInstance;
    const pair = Object.getOwnPropertyDescriptor(wrapper, 'text')!;
    const target = { value: 'target' };
    ngMocks.stubMember(target, 'value', pair.get!, 'get');
    ngMocks.stubMember(target, 'value', pair.set!, 'set');
    const fixture = render(target);
    await fixture.whenStable();

    // The sealed property cannot notify the fixture itself.
    const copy = ngMocks.stub({ value: 'copy' }, target);
    expect(ngMocks.stub(target, 'value', 'set')).toBe(pair.set);
    copy.value = 'updated';
    await fixture.whenStable();
    expect(params.text).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');

    // A caller can also install the scheduled setter itself on another object.
    const scheduled = Object.getOwnPropertyDescriptor(
      target,
      'value',
    )!.set!;
    const other = { value: 'other' };
    ngMocks.stubMember(other, 'value', scheduled, 'set');
    expect(ngMocks.stub(other, 'value', 'set')).toBe(scheduled);
  });

  it('keeps a replacement setter when a second factory starts observing the wrapper', async () => {
    const source = MockRenderFactory('', [], {
      configureTestBed: false,
    });
    const render = MockRenderFactory(TargetComponent, ['value'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    render.configureTestBed();
    const params = { value: 'initial' };
    const wrapper = source(params).componentInstance;
    const setter = (next: string) => {
      params.value = 'stubbed:' + next;
    };
    ngMocks.stubMember(wrapper, 'value', setter, 'set');

    // The getter still reads params when the second factory schedules the setter.
    const fixture = render(wrapper);
    await fixture.whenStable();
    const copy = ngMocks.stub({ value: '' }, wrapper);
    expect(ngMocks.stub(copy, 'value', 'set')).toBe(setter);
    expect(ngMocks.stub(wrapper, 'value', 'set')).toBe(setter);

    wrapper.value = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('stubbed:updated');
  });

  it('observes a copied parameter when its setter was replaced before rendering', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'initial' };
    const first = factory(source);
    const copy = ngMocks.stub({ value: '' }, source);
    const setter = () => undefined;
    ngMocks.stubMember(copy, 'value', setter, 'set');
    const second = factory(copy);
    await second.whenStable();
    first.destroy();
    await second.whenStable();

    // The local setter intercepts writes. The copied getter still reads the source.
    expect(ngMocks.stub(copy, 'value', 'set')).toBe(setter);
    copy.value = 'ignored';
    await second.whenStable();
    expect(source.value).toBe('initial');
    expect(ngMocks.formatText(second)).toBe('initial');

    source.value = 'updated';
    await second.whenStable();
    expect(copy.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('updates a live input after copying a parameter with a local setter', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const target = { value: 'target' };
    const first = factory(source);
    const fixture = factory(target);
    const copy = ngMocks.stub({ value: '' }, source);
    ngMocks.stubMember(copy, 'value', () => undefined, 'set');

    // The target already has listeners when its getter starts reading the source.
    ngMocks.stub(target, copy);
    first.destroy();
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('source');

    source.value = 'updated';
    await fixture.whenStable();
    expect(target.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('updates a live input after copying only the scheduled getter', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const source = { value: 'source' };
    const target = { value: 'target' };
    const first = factory(source);
    const fixture = factory(target);
    const getter = Object.getOwnPropertyDescriptor(
      source,
      'value',
    )!.get!;
    const setter = Object.getOwnPropertyDescriptor(
      target,
      'value',
    )!.set;

    // The target keeps its own setter while the source supplies the displayed value.
    ngMocks.stubMember(target, 'value', getter, 'get');
    first.destroy();
    await fixture.whenStable();
    expect(
      Object.getOwnPropertyDescriptor(target, 'value')!.set,
    ).toBe(setter);
    expect(ngMocks.formatText(fixture)).toBe('source');

    source.value = 'updated';
    await fixture.whenStable();
    expect(target.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('can render swapped parameter bindings again after teardown', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const left = { value: 'left' };
    const right = { value: 'right' };
    const first = factory(left);
    const second = factory(right);
    const saved = ngMocks.stub({ value: '' }, left);
    ngMocks.stub(left, right);
    ngMocks.stub(right, saved);
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('right');
    expect(ngMocks.formatText(second)).toBe('left');

    first.destroy();
    second.destroy();
    const next = factory(left);
    left.value = 'updated';
    await next.whenStable();
    expect(ngMocks.formatText(next)).toBe('updated');
    expect(right.value).toBe('left');
  });

  it('isolates a generated pair installed before rendering', async () => {
    const params = { value: '' };
    const getter = ngMocks.stub(params, 'value', 'get');
    const setter = ngMocks.stub(params, 'value', 'set');
    params.value = 'initial';
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();

    // A copy of generated accessors owns its value even when the source has a live fixture.
    const copy = ngMocks.stub({ value: '' }, params);
    expect(copy.value).toBe('initial');
    copy.value = 'local';
    expect(params.value).toBe('initial');
    expect(ngMocks.stub(params, 'value', 'get')).toBe(getter);
    expect(ngMocks.stub(params, 'value', 'set')).toBe(setter);

    params.value = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
    expect(copy.value).toBe('local');
  });

  it('pairs a generated setter installed before rendering with a later getter', async () => {
    const params = { value: '' };
    const setter = ngMocks.stub(params, 'value', 'set');
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();

    ngMocks.stub(params, 'value', 'get');
    params.value = 'updated';
    await fixture.whenStable();

    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
    expect(ngMocks.stub(params, 'value', 'set')).toBe(setter);
  });

  it('pairs a generated getter installed before rendering with a later setter', async () => {
    const params = { value: '' };
    const getter = ngMocks.stub(params, 'value', 'get');
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();

    ngMocks.stub(params, 'value', 'set');
    params.value = 'updated';
    await fixture.whenStable();

    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
    expect(ngMocks.stub(params, 'value', 'get')).toBe(getter);
  });

  it('keeps explicit accessors installed before rendering', async () => {
    let current = 'initial';
    const getter = () => current;
    const setter = (next: string) => {
      current = `stubbed:${next}`;
    };
    const params = { value: '' };
    ngMocks.stubMember(params, 'value', getter, 'get');
    ngMocks.stubMember(params, 'value', setter, 'set');
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();

    const copy = ngMocks.stub({ value: '' }, params);
    expect(ngMocks.stub(copy, 'value', 'get')).toBe(getter);
    expect(ngMocks.stub(copy, 'value', 'set')).toBe(setter);
    expect(ngMocks.stub(params, 'value', 'get')).toBe(getter);
    expect(ngMocks.stub(params, 'value', 'set')).toBe(setter);
    params.value = 'updated';
    await fixture.whenStable();
    expect(current).toBe('stubbed:updated');
    expect(ngMocks.formatText(fixture)).toBe('stubbed:updated');
  });
});
