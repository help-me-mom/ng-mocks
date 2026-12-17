import {
  ChangeDetectionStrategy,
  Component,
  Input,
} from '@angular/core';

import { MockBuilder, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  changeDetection: ChangeDetectionStrategy.Default,
  selector: 'target-mock-render-factory-value-keys',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ value && value() }}',
})
class TargetComponent {
  @Input('publicValue') public value?: () => string;
}

// @see https://github.com/help-me-mom/ng-mocks/issues/14913
describe('mock-render-factory:value-keys', () => {
  beforeEach(() => MockBuilder(TargetComponent));

  it('binds a template callback to the params that supplied the callable value', () => {
    const source = MockRenderFactory('{{ action() }}', ['action'], {
      configureTestBed: false,
      valueKeys: ['action'],
    });
    const render = MockRenderFactory('{{ action() }}', ['action'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    let receiver: object | undefined;
    const params = {
      action() {
        receiver = this;
        return 'called';
      },
    };

    const first = source(params);
    expect(first.componentInstance.action).toBe(params.action);
    const second = render(first.componentInstance);

    expect(ngMocks.formatText(second)).toBe('called');
    expect(receiver === params).toBe(true);
  });

  it('refreshes the receiver after copying a new binding for the same method', () => {
    const source = MockRenderFactory('{{ action() }}', ['action'], {
      configureTestBed: false,
      valueKeys: ['action'],
    });
    const render = MockRenderFactory('{{ action() }}', ['action'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    let receiver: object | undefined;
    const params = {
      action() {
        receiver = this;
        return 'called';
      },
    };
    const first = source(params);
    const second = render(first.componentInstance);
    const original = second.componentInstance.action;
    expect(receiver === params).toBe(true);

    // Both owners expose the same function. Only the receiver changes.
    const other = { action: params.action };
    const replacement = source(other);
    ngMocks.stub(
      first.componentInstance,
      replacement.componentInstance,
    );
    second.componentInstance.action();

    expect(receiver === other).toBe(true);
    expect(second.componentInstance.action).not.toBe(original);
  });

  it('calls a copied template callback on the params that supplied it', () => {
    const render = MockRenderFactory('{{ action() }}', ['action']);
    let receiver: object | undefined;
    const params = {
      action() {
        receiver = this;
        return 'source';
      },
    };
    const source = render(params);
    const target = render({ action: (): string => 'target' });
    const original = source.componentInstance.action;

    // Angular calls the copied getter and method on the target wrapper.
    ngMocks.stub(target.componentInstance, source.componentInstance);
    target.detectChanges();
    expect(ngMocks.formatText(target)).toBe('source');
    expect(receiver === params).toBe(true);

    // Reading either wrapper must keep the other callback stable.
    const copy = target.componentInstance.action;
    expect(source.componentInstance.action).toBe(original);
    expect(target.componentInstance.action).toBe(copy);
    const read = Object.getOwnPropertyDescriptor(
      source.componentInstance,
      'action',
    )!.get!;
    expect(read()).toBe(original);
    const other = {};
    copy.call(other);
    expect(receiver === other).toBe(true);
  });

  it('preserves callable inputs when copying a callback from another wrapper', () => {
    const source = MockRenderFactory('', ['publicValue', 'extra']);
    const render = MockRenderFactory(
      TargetComponent,
      ['publicValue', 'extra'],
      { valueKeys: ['extra'] },
    );
    source.configureTestBed();
    render.configureTestBed();
    const params = {
      publicValue: () => 'source',
      extra: () => 'extra',
    };
    const first = source(params);
    const second = render({
      publicValue: (): string => 'target',
      extra: (): string => 'target',
    });
    const callback = first.componentInstance.publicValue;

    // Both the aliased input and the explicit value key belong to the target.
    ngMocks.stub(second.componentInstance, first.componentInstance);
    second.detectChanges();
    expect(second.point.componentInstance.value).toBe(
      params.publicValue,
    );
    expect(second.componentInstance.extra).toBe(params.extra);
    expect(first.componentInstance.publicValue).toBe(callback);
    expect(callback).not.toBe(params.publicValue);

    first.destroy();
    params.publicValue = () => 'updated';
    second.detectChanges();
    expect(second.point.componentInstance.value).toBe(
      params.publicValue,
    );
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('calls a copied value as a template method on the original params', () => {
    const source = MockRenderFactory('{{ action() }}', ['action'], {
      valueKeys: ['action'],
    });
    const render = MockRenderFactory('{{ action() }}', ['action']);
    expect(render.declaration).toBe(source.declaration);
    let receiver: object | undefined;
    const params = {
      action() {
        receiver = this;
        return 'source';
      },
    };
    const first = source(params);
    const second = render({ action: (): string => 'target' });

    // The factories share a declaration, but only the first treats action as data.
    ngMocks.stub(second.componentInstance, first.componentInstance);
    second.detectChanges();
    expect(ngMocks.formatText(second)).toBe('source');
    expect(receiver === params).toBe(true);
    const callback = second.componentInstance.action;
    expect(callback).not.toBe(params.action);
    expect(first.componentInstance.action).toBe(params.action);
    expect(second.componentInstance.action).toBe(callback);

    const replacement = function (this: object) {
      receiver = this;
      return 'updated';
    };
    second.componentInstance.action = replacement;
    second.detectChanges();
    expect(receiver === params).toBe(true);
    expect(ngMocks.formatText(second)).toBe('updated');
    expect(first.componentInstance.action).toBe(replacement);
  });

  it('preserves a callable input when its getter comes from a different key', () => {
    const source = MockRenderFactory('', ['read'], {
      valueKeys: ['read'],
    });
    const copy = MockRenderFactory(TargetComponent, ['publicValue']);
    source.configureTestBed();
    copy.configureTestBed();
    const params = { read: () => 'source' };
    const first = source(params);
    const second = copy({ publicValue: (): string => 'target' });
    const getter = Object.getOwnPropertyDescriptor(
      first.componentInstance,
      'read',
    )!.get!;

    // The target preserves the function under its public input name.
    ngMocks.stubMember(
      second.componentInstance,
      'publicValue',
      getter,
      'get',
    );
    second.detectChanges();
    expect(second.point.componentInstance.value).toBe(params.read);
    expect(ngMocks.formatText(second)).toBe('source');
    expect(first.componentInstance.read).toBe(params.read);
  });

  it('keeps the callback receiver when the old getter name is a value key on the target', () => {
    const source = MockRenderFactory('', ['read']);
    const render = MockRenderFactory(
      '{{ action() }}',
      ['read', 'action'],
      { valueKeys: ['read'] },
    );
    source.configureTestBed();
    render.configureTestBed();
    let receiver: object | undefined;
    const params = {
      read() {
        receiver = this;
        return 'source';
      },
    };
    const first = source(params);
    const read = () => 'local';
    let reads = 0;
    const second = render({
      get read() {
        reads += 1;
        return read;
      },
      action: (): string => 'target',
    });
    const getter = Object.getOwnPropertyDescriptor(
      first.componentInstance,
      'read',
    )!.get!;

    // Only the target's own read field is data. The template calls action as a method.
    ngMocks.stubMember(
      second.componentInstance,
      'action',
      getter,
      'get',
    );
    second.detectChanges();
    expect(receiver === params).toBe(true);
    expect(ngMocks.formatText(second)).toBe('source');
    expect(reads).toBe(0);
    expect(second.componentInstance.read).toBe(read);
    expect(second.componentInstance.action).not.toBe(params.read);
  });

  it('reads one getter as both a callable value and a method on the same wrapper', () => {
    const render = MockRenderFactory(
      '{{ action() }}',
      ['read', 'action'],
      {
        valueKeys: ['read'],
      },
    );
    let receiver: object | undefined;
    const params = {
      read() {
        receiver = this;
        return 'source';
      },
      action: (): string => 'target',
    };
    const fixture = render(params);
    const wrapper = fixture.componentInstance;
    const getter = Object.getOwnPropertyDescriptor(
      wrapper,
      'read',
    )!.get!;

    ngMocks.stubMember(wrapper, 'action', getter, 'get');
    fixture.detectChanges();

    expect(ngMocks.formatText(fixture)).toBe('source');
    expect(receiver === params).toBe(true);
    expect(wrapper.read).toBe(params.read);
    expect(wrapper.action).not.toBe(params.read);
    expect(ngMocks.stub(wrapper, 'action', 'get')).toBe(getter);
  });

  it('keeps an inherited renamed getter when adding an explicit setter', () => {
    const params = { read: 'original' };
    const source = MockRenderFactory('', ['read'])(
      params,
    ).componentInstance;
    const getter = Object.getOwnPropertyDescriptor(
      source,
      'read',
    )!.get!;
    const parent = { action: '' };
    ngMocks.stubMember(parent, 'action', getter, 'get');
    const child: typeof parent = Object.create(parent);

    ngMocks.stubMember(child, 'action', () => undefined, 'set');
    ngMocks.stubMember(parent, 'action', () => 'new', 'get');
    expect(ngMocks.stub(child, 'action', 'get')).toBe(getter);
    expect(child.action).toBe('original');
    params.read = 'updated';
    expect(child.action).toBe('updated');
    expect(parent.action).toBe('new');
  });

  it('keeps an inherited renamed getter when generating a setter', () => {
    const params = { read: 'original' };
    const source = MockRenderFactory('', ['read'])(
      params,
    ).componentInstance;
    const getter = Object.getOwnPropertyDescriptor(
      source,
      'read',
    )!.get!;
    const parent = { action: '' };
    ngMocks.stubMember(parent, 'action', getter, 'get');
    const child: typeof parent = Object.create(parent);

    const setter = ngMocks.stub(child, 'action', 'set');
    expect(ngMocks.stub(child, 'action', 'get')).toBe(getter);
    expect(ngMocks.stub(child, 'action', 'set')).toBe(setter);
    child.action = 'local';
    expect(child.action).toBe('original');
    expect(params.read).toBe('original');
  });

  it('restores a renamed getter to its original key after copying the wrapper', () => {
    const render = MockRenderFactory('', ['read', 'action'], {
      valueKeys: ['read'],
    });
    const params = { read: () => 'value', action: () => 'method' };
    const source = render(params).componentInstance;
    const target = render({ ...params }).componentInstance;
    const getter = Object.getOwnPropertyDescriptor(
      source,
      'read',
    )!.get!;
    ngMocks.stubMember(source, 'action', getter, 'get');
    ngMocks.stub(target, source);

    const renamed = Object.getOwnPropertyDescriptor(
      target,
      'action',
    )!.get!;
    ngMocks.stubMember(target, 'read', renamed, 'get');

    expect(target.read).toBe(params.read);
    expect(ngMocks.stub(target, 'action', 'get')).toBe(getter);
    expect(target.action).not.toBe(params.read);
  });

  it('retains a callback replacement made while cloning the previous method', () => {
    const render = MockRenderFactory('', ['action']);
    const params = { action: () => 'initial' };
    const wrapper = render(params).componentInstance;
    params.action = new Proxy(() => 'outer', {
      ownKeys: target => {
        wrapper.action = () => 'next';
        return Reflect.ownKeys(target);
      },
    });

    expect(wrapper.action()).toBe('outer');
    expect(wrapper.action()).toBe('next');
  });

  it('keeps value and callback policies separate for factories sharing a cached wrapper', () => {
    const valueOptions = {
      configureTestBed: false,
      valueKeys: ['value'],
    };
    const callbackOptions = {
      configureTestBed: false,
      valueKeys: [],
    };
    const valueFactory = MockRenderFactory(
      '{{ value() }}',
      ['label', 'value'],
      valueOptions,
    );
    const callbackFactory = MockRenderFactory(
      '{{ value() }}',
      ['label', 'value'],
      callbackOptions,
    );
    expect(callbackFactory.declaration).toBe(
      valueFactory.declaration,
    );
    valueFactory.configureTestBed();

    const value = () => 'value';
    const valueFixture = valueFactory({ label: 'value', value });
    let receiver: object | undefined;
    const callbackParams = {
      label: 'callback',
      value() {
        receiver = this;

        return this.label;
      },
    };
    const callbackFixture = callbackFactory(callbackParams);
    const callback = callbackFixture.componentInstance.value;

    expect(valueFixture.componentInstance.value).toBe(value);
    expect(ngMocks.formatText(valueFixture)).toEqual('value');
    expect(callback).not.toBe(callbackParams.value);
    expect(callbackFixture.componentInstance.value).toBe(callback);
    expect(receiver).toBe(callbackParams);
    expect(ngMocks.formatText(callbackFixture)).toEqual('callback');

    callbackFixture.componentInstance.value = function (this: {
      label: string;
    }) {
      receiver = this;

      return `updated:${this.label}`;
    };
    callbackFixture.detectChanges();
    const replacement = callbackFixture.componentInstance.value;

    expect(replacement).not.toBe(callback);
    expect(replacement).not.toBe(callbackParams.value);
    expect(callbackFixture.componentInstance.value).toBe(replacement);
    expect(receiver).toBe(callbackParams);
    expect(ngMocks.formatText(callbackFixture)).toEqual(
      'updated:callback',
    );
    expect(valueFixture.componentInstance.value).toBe(value);

    const nextValueFixture = valueFactory({ label: 'value', value });

    expect(nextValueFixture.componentInstance.value).toBe(value);
    expect(callbackFixture.componentInstance.value).toBe(replacement);
  });

  it('preserves a callable assigned later to an explicitly bound missing key', () => {
    const options = {
      configureTestBed: false,
      valueKeys: ['value'],
    };
    const factory = MockRenderFactory<TargetComponent>(
      '<target-mock-render-factory-value-keys [publicValue]="value"></target-mock-render-factory-value-keys>',
      ['value'],
      options,
    );
    factory.configureTestBed();
    const params: { value?: () => string } = {};
    const fixture = factory(params);

    expect(fixture.componentInstance.value).toBeUndefined();
    expect(fixture.point.componentInstance.value).toBeUndefined();
    expect(ngMocks.formatText(fixture)).toEqual('');

    const value = () => 'assigned later';
    params.value = value;
    fixture.detectChanges();

    expect(fixture.componentInstance.value).toBe(value);
    expect(fixture.point.componentInstance.value).toBe(value);
    expect(ngMocks.formatText(fixture)).toEqual('assigned later');

    const replacement = () => 'wrapper assignment';
    fixture.componentInstance.value = replacement;
    fixture.detectChanges();

    expect(params.value).toBe(replacement);
    expect(fixture.point.componentInstance.value).toBe(replacement);
    expect(ngMocks.formatText(fixture)).toEqual('wrapper assignment');
  });

  it('preserves automatic component input aliases with an empty valueKeys list', () => {
    const options = {
      configureTestBed: false,
      valueKeys: [],
    };
    const factory = MockRenderFactory(
      TargetComponent,
      ['publicValue', 'extra'],
      options,
    );
    factory.configureTestBed();
    const value = () => 'automatic input';
    const extra = () => 'ordinary callback';
    const fixture = factory({ publicValue: value, extra });

    expect(fixture.componentInstance.publicValue).toBe(value);
    expect(fixture.point.componentInstance.value).toBe(value);
    expect(ngMocks.formatText(fixture)).toEqual('automatic input');
    expect(fixture.componentInstance.extra).not.toBe(extra);
    expect(fixture.componentInstance.extra()).toEqual(
      'ordinary callback',
    );
  });

  it('adds explicit value keys without replacing automatic component input aliases', () => {
    const options = {
      configureTestBed: false,
      valueKeys: ['extra'],
    };
    const factory = MockRenderFactory(
      TargetComponent,
      ['publicValue', 'extra'],
      options,
    );
    factory.configureTestBed();
    const value = () => 'automatic input';
    const extra = () => 'explicit value';
    const fixture = factory({ publicValue: value, extra });

    expect(fixture.componentInstance.publicValue).toBe(value);
    expect(fixture.point.componentInstance.value).toBe(value);
    expect(ngMocks.formatText(fixture)).toEqual('automatic input');
    expect(fixture.componentInstance.extra).toBe(extra);
    expect(fixture.componentInstance.extra()).toEqual(
      'explicit value',
    );
  });
});
