import { Component, EventEmitter, Output } from '@angular/core';
import { Subject } from 'rxjs';

import {
  MockBuilder,
  MockRender,
  MockRenderFactory,
  ngMocks,
} from 'ng-mocks';

type Payload = string | ((value: string) => void) | Subject<string>;

@Component({
  selector: 'target-output-payload',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @Output() public readonly changed = new EventEmitter<Payload>();
}

describe('mock-render-param-ref:output payload', () => {
  beforeEach(() => MockBuilder(TargetComponent));

  it('stores successive events without invoking a previously emitted function', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const fixture = MockRender(TargetComponent, params);
    const output = fixture.point.componentInstance.changed;

    output.emit(payload);
    expect(params.changed).toBe(payload);
    expect(fixture.componentInstance.changed).toBe(payload);

    output.emit('second');
    expect(calls).toEqual([]);
    expect(params.changed).toBe('second');
  });

  it('replaces ordinary objects without treating their data as callbacks', () => {
    const params: {
      changed: string | { emit: string; next: string };
    } = {
      changed: { emit: 'first', next: 'second' },
    };
    const fixture = MockRender(TargetComponent, params);
    fixture.point.componentInstance.changed.emit('updated');

    expect(params.changed).toEqual('updated');
  });

  it('replaces an emitted subject without sending it the next event', () => {
    const values: string[] = [];
    const payload = new Subject<string>();
    payload.subscribe(value => values.push(value));
    const params: { changed?: Payload } = { changed: undefined };
    const fixture = MockRender(TargetComponent, params);
    const output = fixture.point.componentInstance.changed;

    output.emit(payload);
    expect(params.changed).toBe(payload);
    output.emit('second');
    expect(values).toEqual([]);
    expect(params.changed).toBe('second');
  });

  it('shares assigned events when two fixtures use the same params', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(params);
    const second = factory(params);

    first.point.componentInstance.changed.emit(payload);
    expect(second.componentInstance.changed).toBe(payload);
    second.point.componentInstance.changed.emit('second');
    expect(calls).toEqual([]);
    expect(params.changed).toBe('second');
  });

  it('replaces an emitted function through a second wrapper without calling it', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(params);
    const second = factory(first.componentInstance);

    first.point.componentInstance.changed.emit(payload);
    expect(second.componentInstance.changed).toBe(payload);
    second.point.componentInstance.changed.emit('second');

    expect(calls).toEqual([]);
    expect(params.changed).toBe('second');
  });

  it('preserves a function emitted by the second wrapper as data on both wrappers', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(params);
    const second = factory(first.componentInstance);

    second.point.componentInstance.changed.emit(payload);
    expect(params.changed).toBe(payload);
    expect(first.componentInstance.changed).toBe(payload);
    expect(second.componentInstance.changed).toBe(payload);

    first.point.componentInstance.changed.emit('next');
    expect(calls).toEqual([]);
    expect(params.changed).toBe('next');
  });

  it('keeps an emitted callback as data through an inherited parameter binding', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(params);
    const inherited: typeof params = Object.create(
      first.componentInstance,
    );
    const second = factory(inherited);

    first.point.componentInstance.changed.emit(payload);
    expect(second.componentInstance.changed).toBe(payload);
    second.point.componentInstance.changed.emit('second');

    expect(calls).toEqual([]);
    expect(params.changed).toBe('second');
  });

  it('shadows an inherited function payload without calling it', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const parent: { changed?: Payload } = { changed: undefined };
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(parent);
    const child: typeof parent = Object.create(parent);
    const second = factory(child);

    first.point.componentInstance.changed.emit(payload);
    expect(second.componentInstance.changed).toBe(payload);
    second.point.componentInstance.changed.emit('child');
    expect(calls).toEqual([]);
    expect(child.changed).toBe('child');
    expect(parent.changed).toBe(payload);

    first.point.componentInstance.changed.emit('parent');
    expect(calls).toEqual([]);
    expect(parent.changed).toBe('parent');
    expect(child.changed).toBe('child');
  });

  it('uses the parent event again after deleting a child output', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const parent: { changed?: Payload } = { changed: undefined };
    const child: typeof parent = Object.create(parent);
    const grandchild: typeof parent = Object.create(child);
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(parent);
    const second = factory(child);
    const third = factory(grandchild);

    first.point.componentInstance.changed.emit(payload);
    second.point.componentInstance.changed.emit('child');
    expect(child.changed).toBe('child');

    // Both descendants read the parent field again after deletion.
    delete child.changed;
    expect(third.componentInstance.changed).toBe(payload);
    expect(second.componentInstance.changed).toBe(payload);
    second.point.componentInstance.changed.emit('next');
    expect(calls).toEqual([]);
    expect(child).toEqual({ changed: 'next' });
    expect(parent.changed).toBe(payload);
  });

  it('keeps an event stored by an intermediate receiver of an inherited setter', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const parent: { stored: Payload; changed: Payload } = {
      stored: 'initial',
      get changed(): Payload {
        return this.stored;
      },
      set changed(value: Payload) {
        this.stored = value;
      },
    };
    const child: typeof parent = Object.create(parent);
    const grandchild: typeof parent = Object.create(child);
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(child);
    const second = factory(grandchild);

    // The setter belongs to the parent, but the child stores the event.
    first.point.componentInstance.changed.emit(payload);
    expect(second.componentInstance.changed).toBe(payload);
    second.point.componentInstance.changed.emit('next');
    expect(calls).toEqual([]);
    expect(parent.stored).toBe('initial');
    expect(child.stored).toBe(payload);
    expect(grandchild.stored).toBe('next');
  });

  it('keeps a function payload as data through an inherited accessor', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    let reads = 0;
    const parent: { stored: Payload; changed: Payload } = {
      stored: 'initial',
      get changed(): Payload {
        reads += 1;
        return this.stored;
      },
      set changed(value: Payload) {
        this.stored = value;
      },
    };
    const child: typeof parent = Object.create(parent);
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(parent);
    const second = factory(child);

    // The getter returns the parent's event until the child stores its own.
    first.point.componentInstance.changed.emit(payload);
    expect(second.componentInstance.changed).toBe(payload);
    expect(reads).toBe(2);
    second.point.componentInstance.changed.emit('child');
    expect(reads).toBe(3);
    expect(calls).toEqual([]);
    expect(child.stored).toBe('child');
    expect(parent.stored).toBe(payload);
  });

  it('keeps an inherited event when the setter rejects a new callback', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const rejected = () => calls.push('rejected');
    const parent: { stored: Payload; changed: Payload } = {
      stored: 'initial',
      get changed(): Payload {
        return this.stored;
      },
      set changed(value: Payload) {
        if (value !== rejected) {
          this.stored = value;
        }
      },
    };
    const child: typeof parent = Object.create(parent);
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(parent);
    const second = factory(child);

    first.point.componentInstance.changed.emit(payload);
    second.componentInstance.changed = rejected;
    second.point.componentInstance.changed.emit('next');

    expect(calls).toEqual([]);
    expect(child.stored).toBe('next');
    expect(parent.stored).toBe(payload);
  });

  it('uses an explicitly assigned child callback even when the parent emitted it', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const parent: { stored: Payload; changed: Payload } = {
      stored: 'initial',
      get changed(): Payload {
        return this.stored;
      },
      set changed(value: Payload) {
        this.stored = value;
      },
    };
    const child: typeof parent = Object.create(parent);
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(parent);
    const second = factory(child);

    first.point.componentInstance.changed.emit(payload);
    second.componentInstance.changed = payload;
    second.point.componentInstance.changed.emit('one');
    second.point.componentInstance.changed.emit('two');
    first.point.componentInstance.changed.emit('parent');
    expect(calls).toEqual(['one', 'two']);
    expect(child.stored).toBe(payload);
    expect(parent.stored).toBe('parent');
  });

  it('keeps the existing child handler when the parent later emits it', () => {
    let receiver: object | undefined;
    const handler = function (this: object) {
      receiver = this;
    };
    const parent: { stored: Payload; changed: Payload } = {
      stored: 'initial',
      get changed(): Payload {
        return this.stored;
      },
      set changed(value: Payload) {
        this.stored = value;
      },
    };
    const child: typeof parent = Object.create(parent);
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(parent);
    const second = factory(child);

    second.componentInstance.changed = handler;
    first.point.componentInstance.changed.emit(handler);
    second.point.componentInstance.changed.emit('child');
    expect(receiver === child).toBe(true);
    expect(child.stored).toBe(handler);
    expect(parent.stored).toBe(handler);
  });

  it('remembers a child callback invoked before the parent emits it', () => {
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const parent: { stored: Payload; changed: Payload } = {
      stored: 'initial',
      get changed(): Payload {
        return this.stored;
      },
      set changed(value: Payload) {
        this.stored = value;
      },
    };
    const child: typeof parent = Object.create(parent);
    child.changed = handler;
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(parent);
    const second = factory(child);

    second.point.componentInstance.changed.emit('before');
    first.point.componentInstance.changed.emit(handler);
    second.point.componentInstance.changed.emit('after');

    expect(calls).toEqual(['before', 'after']);
    expect(child.stored).toBe(handler);
    expect(parent.stored).toBe(handler);
  });

  it('reads the original callback once and calls it on params through a second wrapper', () => {
    const calls: string[] = [];
    let receiver: object | undefined;
    let reads = 0;
    const handler = function (this: object, value: string) {
      receiver = this;
      calls.push(value);
    };
    const params = {
      get changed() {
        reads += 1;
        return handler;
      },
    };
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(params);
    const second = factory(first.componentInstance);
    expect(reads).toBe(0);

    second.point.componentInstance.changed.emit('event');

    expect(receiver === params).toBe(true);
    expect(reads).toBe(1);
    expect(calls).toEqual(['event']);
  });

  it('uses the local output handler after copying another wrapper', () => {
    const calls: string[] = [];
    const render = MockRenderFactory(TargetComponent, ['changed']);
    const target = render({
      changed: (value: string) => calls.push('original:' + value),
    });
    const source = render({
      changed: (value: string) => calls.push('source:' + value),
    });
    ngMocks.stub(target.componentInstance, source.componentInstance);
    target.point.componentInstance.changed.emit('copied');

    // Replacing only the target getter must leave the source handler intact.
    const local = (value: string) => calls.push('local:' + value);
    ngMocks.stubMember(
      target.componentInstance,
      'changed',
      () => local,
      'get',
    );
    target.point.componentInstance.changed.emit('first');
    source.point.componentInstance.changed.emit('second');
    expect(calls).toEqual([
      'source:copied',
      'local:first',
      'source:second',
    ]);
  });

  it('uses the callback selected by a wrapper getter copied from another key', () => {
    const calls: string[] = [];
    let receiver: object | undefined;
    let reads = 0;
    const params = {
      get changed() {
        reads += 1;
        return (value: string) => calls.push('original:' + value);
      },
      onChange(value: string) {
        receiver = this;
        calls.push(value);
      },
    };
    const fixture = MockRender(TargetComponent, params);
    const wrapper = fixture.componentInstance;
    const getter = Object.getOwnPropertyDescriptor(
      wrapper,
      'onChange',
    )!.get!;

    // The output name stays the same, but its getter now reads params.onChange.
    ngMocks.stubMember(wrapper, 'changed', getter, 'get');
    fixture.point.componentInstance.changed.emit('event');

    expect(calls).toEqual(['event']);
    expect(receiver === params).toBe(true);
    expect(reads).toBe(0);
  });

  it('keeps a function as data on the original output after copying only a getter', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { changed?: Payload; alias?: Payload } = {
      changed: undefined,
      alias: undefined,
    };
    const render = MockRenderFactory(TargetComponent, ['changed']);
    const first = render(params);
    const second = render(params);
    const getter = Object.getOwnPropertyDescriptor(
      first.componentInstance,
      'alias',
    )!.get!;

    // The retained setter writes to changed, which the second fixture still reads.
    ngMocks.stubMember(
      first.componentInstance,
      'changed',
      getter,
      'get',
    );
    first.point.componentInstance.changed.emit(payload);
    expect(params.alias).toBeUndefined();
    expect(params.changed).toBe(payload);
    expect(second.componentInstance.changed).toBe(payload);

    second.point.componentInstance.changed.emit('next');
    expect(calls).toEqual([]);
    expect(params.changed).toBe('next');
  });

  it('keeps a function as data at the destination of a copied setter', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { changed?: Payload; alias?: Payload } = {
      changed: undefined,
      alias: undefined,
    };
    const fixture = MockRender(TargetComponent, params);
    const wrapper = fixture.componentInstance;
    const alias = Object.getOwnPropertyDescriptor(wrapper, 'alias')!;
    const output = fixture.point.componentInstance.changed;

    ngMocks.stubMember(wrapper, 'changed', alias.set!, 'set');
    output.emit(payload);
    expect(params.changed).toBeUndefined();
    expect(params.alias).toBe(payload);
    expect(wrapper.alias).toBe(payload);

    // Point the reader at the same field after the first event was stored.
    ngMocks.stubMember(wrapper, 'changed', alias.get!, 'get');
    output.emit('next');
    expect(calls).toEqual([]);
    expect(params.alias).toBe('next');
  });

  it('keeps the original output receiver through a wrapper with explicit value keys', () => {
    let receiver: object | undefined;
    const events: string[] = [];
    const params = {
      changed(value: string) {
        receiver = this;
        events.push(value);
      },
    };
    const factory = MockRenderFactory(TargetComponent, ['changed'], {
      valueKeys: ['changed'],
    });
    const first = factory(params);
    const second = factory(first.componentInstance);

    expect(second.componentInstance.changed).toBe(params.changed);
    second.point.componentInstance.changed.emit('second');

    expect(events).toEqual(['second']);
    expect(receiver === params).toBe(true);
  });

  it('assigns the next event when a setter emits again during the write', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    let current: Payload | undefined;
    const fixture = MockRender(TargetComponent, {
      get changed(): Payload | undefined {
        return current;
      },
      set changed(value: Payload | undefined) {
        current = value;
        if (value === payload) {
          output.emit('nested');
        }
      },
    });

    const output: EventEmitter<Payload> =
      fixture.point.componentInstance.changed;
    output.emit(payload);
    expect(calls).toEqual([]);
    expect(current).toBe('nested');
  });

  it('keeps the outer payload when a setter emits before storing it', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    let current: Payload | undefined;
    const fixture = MockRender(TargetComponent, {
      get changed(): Payload | undefined {
        return current;
      },
      set changed(value: Payload | undefined) {
        if (value === payload) {
          output.emit('nested');
        }
        current = value;
      },
    });

    const output: EventEmitter<Payload> =
      fixture.point.componentInstance.changed;
    output.emit(payload);
    expect(fixture.componentInstance.changed).toBe(payload);
    output.emit('last');
    expect(calls).toEqual([]);
    expect(current).toBe('last');
  });

  it('keeps the previous payload during a nested emission before replacement', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const writes: Array<Payload | undefined> = [];
    const fixture = MockRender(TargetComponent, {
      get changed(): Payload | undefined {
        return writes[writes.length - 1];
      },
      set changed(value: Payload | undefined) {
        if (value === 'second') {
          output.emit('nested');
        }
        writes.push(value);
      },
    });

    const output: EventEmitter<Payload> =
      fixture.point.componentInstance.changed;
    output.emit(payload);
    output.emit('second');
    expect(calls).toEqual([]);
    expect(writes).toEqual([payload, 'nested', 'second']);
  });

  it('passes emitted values through a replacement wrapper setter', () => {
    const params: { changed?: Payload } = { changed: undefined };
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const fixture = factory(params);
    const other = factory(params);
    const writes: Payload[] = [];
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const output = fixture.point.componentInstance.changed;
    ngMocks.stubMember(
      fixture.componentInstance,
      'changed',
      (value: Payload) => {
        writes.push(value);
      },
      'set',
    );

    output.emit('first');
    expect(writes).toEqual(['first']);
    expect(params.changed).toBeUndefined();

    // Another fixture can write a function to the shared parameters.
    other.point.componentInstance.changed.emit(payload);
    output.emit('second');
    output.emit('third');
    expect(writes).toEqual(['first', 'second', 'third']);
    expect(calls).toEqual([]);
    expect(params.changed).toBe(payload);
  });

  it('keeps the previous payload when a setter ignores an event', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    let current: Payload | undefined;
    const fixture = MockRender(TargetComponent, {
      get changed(): Payload | undefined {
        return current;
      },
      set changed(value: Payload | undefined) {
        if (value !== 'ignore') {
          current = value;
        }
      },
    });

    const output = fixture.point.componentInstance.changed;
    output.emit(payload);
    output.emit('ignore');
    expect(fixture.componentInstance.changed).toBe(payload);
    output.emit('last');
    expect(calls).toEqual([]);
    expect(current).toBe('last');
  });

  it('keeps a payload when the params setter ignores a wrapper assignment', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    let current: Payload | undefined;
    const fixture = MockRender(TargetComponent, {
      get changed(): Payload | undefined {
        return current;
      },
      set changed(value: Payload | undefined) {
        if (value !== 'ignore') {
          current = value;
        }
      },
    });

    const output = fixture.point.componentInstance.changed;
    output.emit(payload);
    fixture.componentInstance.changed = 'ignore';
    output.emit('next');
    expect(calls).toEqual([]);
    expect(current).toBe('next');
  });

  it('replaces a payload when a one-time getter removes itself', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const fixture = MockRender(TargetComponent, params);
    const output = fixture.point.componentInstance.changed;
    output.emit(payload);
    Object.defineProperty(params, 'changed', {
      configurable: true,
      get: () => {
        delete params.changed;
        return payload;
      },
    });

    output.emit('next');
    expect(calls).toEqual([]);
    expect(params.changed).toBe('next');
  });

  it('keeps a function as data when a wrapper stub triggers a new emission', () => {
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    let current: Payload | undefined;
    let first = true;
    const fixture = MockRender(TargetComponent, {
      get changed(): Payload | undefined {
        return current;
      },
      set changed(value: Payload | undefined) {
        if (first) {
          first = false;
          output.emit(payload);
        } else {
          current = value;
        }
      },
    });
    const output: EventEmitter<Payload> =
      fixture.point.componentInstance.changed;

    ngMocks.stubMember(fixture.componentInstance, 'changed', payload);
    expect(current).toBe(payload);
    output.emit('next');

    expect(calls).toEqual([]);
    expect(current).toBe('next');
  });

  it('uses a replacement parameter getter without reading it during stubbing', () => {
    let reads = 0;
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const fixture = MockRender(TargetComponent, params);
    const output = fixture.point.componentInstance.changed;

    output.emit(handler);
    ngMocks.stubMember(
      params,
      'changed',
      () => {
        reads += 1;
        return handler;
      },
      'get',
    );
    expect(reads).toBe(0);
    output.emit('next');

    expect(reads).toBe(1);
    expect(calls).toEqual(['next']);
  });

  it('uses a former function payload as an explicit parameter stub', () => {
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const fixture = MockRender(TargetComponent, params);
    const output = fixture.point.componentInstance.changed;

    output.emit(handler);
    expect(params.changed).toBe(handler);
    ngMocks.stubMember(params, 'changed', handler);
    output.emit('next');

    expect(calls).toEqual(['next']);
    expect(params.changed).toBe(handler);
  });

  it('keeps the same payload as data on an independent parameter object', () => {
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const firstParams: { changed?: Payload } = { changed: undefined };
    const secondParams: { changed?: Payload } = {
      changed: undefined,
    };
    const render = MockRenderFactory(TargetComponent, ['changed']);
    const first = render(firstParams);
    const second = render(secondParams);

    first.point.componentInstance.changed.emit(handler);
    second.point.componentInstance.changed.emit(handler);
    ngMocks.stubMember(firstParams, 'changed', handler);
    second.point.componentInstance.changed.emit('second');
    first.point.componentInstance.changed.emit('first');

    expect(calls).toEqual(['first']);
    expect(firstParams.changed).toBe(handler);
    expect(secondParams.changed).toBe('second');
  });

  it('uses an emitted subject as a handler after a partial parameter stub', () => {
    const calls: string[] = [];
    const handler = new Subject<string>();
    const subscription = handler.subscribe(value =>
      calls.push(value),
    );
    const params: { changed?: Payload } = { changed: undefined };
    const render = MockRenderFactory(TargetComponent, ['changed']);
    const first = render(params);
    const second = render(params);

    first.point.componentInstance.changed.emit(handler);
    expect(params.changed).toBe(handler);
    ngMocks.stub(params, { changed: handler });
    second.point.componentInstance.changed.emit('next');
    subscription.unsubscribe();

    expect(calls).toEqual(['next']);
    expect(params.changed).toBe(handler);
  });

  it('calls an emitted function after the wrapper explicitly assigns it as a handler', () => {
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const fixture = MockRender(TargetComponent, params);
    const output = fixture.point.componentInstance.changed;

    output.emit(handler);
    fixture.componentInstance.changed = undefined;
    fixture.componentInstance.changed = handler;
    output.emit('next');
    expect(calls).toEqual(['next']);
    expect(params.changed).toBe(handler);
  });

  it('accepts a former payload as a params callback after a new value', () => {
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const fixture = MockRender(TargetComponent, params);
    const output = fixture.point.componentInstance.changed;

    output.emit(handler);
    output.emit('replacement');
    params.changed = handler;
    output.emit('next');
    expect(calls).toEqual(['next']);
    expect(params.changed).toBe(handler);
  });

  it('uses the same function as a callback when another fixture supplies it', () => {
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { changed?: Payload } = { changed: undefined };
    const factory = MockRenderFactory(TargetComponent, ['changed']);
    const first = factory(params);
    const second = factory({ changed: handler });

    first.point.componentInstance.changed.emit(handler);
    second.point.componentInstance.changed.emit('other');
    expect(calls).toEqual(['other']);

    // An explicit replacement on params must still select a new handler.
    params.changed = value => calls.push('updated:' + value);
    first.point.componentInstance.changed.emit('first');
    expect(calls).toEqual(['other', 'updated:first']);
  });
});
