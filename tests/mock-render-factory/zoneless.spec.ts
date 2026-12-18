import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  Output,
  Pipe,
  provideZonelessChangeDetection,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'target-mock-render-factory-zoneless',
  standalone: false,
  template: '{{ value }}',
})
class TargetComponent {
  @Input() public value?: string;
}

@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  selector: 'target-numeric-binding-zoneless',
  standalone: false,
  template: '{{ value }}',
})
class NumericComponent {
  @Input('0') public value?: string;
}

type Action = string | ((value: string) => void);

@Component({
  selector: 'target-shared-action',
  standalone: false,
  template: '',
})
class ActionComponent {
  @Input('action') public current?: Action;
  @Output('action') public changed = new EventEmitter<Action>();
}

@Pipe({ name: 'echo', standalone: false })
class EchoPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

describe('mock-render-factory:zoneless', () => {
  // Some included runners load Zone.js, so explicit zoneless setup emits NG0914.
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
      providers: [provideZonelessChangeDetection()],
    });
  });

  it('keeps the parameter getter when scheduling a wrapper with a replaced setter', () => {
    const render = MockRenderFactory('', ['read']);
    const params = { read: () => 'original' };
    const first = render(params).componentInstance;
    ngMocks.stubMember(first, 'read', () => undefined, 'set');

    // The second render observes the remaining getter before the copy.
    const second = render(first).componentInstance;
    const before = Object.getOwnPropertyDescriptor(params, 'read');
    ngMocks.stub(params, second);

    expect(Object.getOwnPropertyDescriptor(params, 'read')).toEqual(
      before,
    );
  });

  it('keeps the parameter setter when scheduling a wrapper with a replaced getter', () => {
    const render = MockRenderFactory('', ['read']);
    const params = { read: () => 'original' };
    const first = render(params).componentInstance;
    ngMocks.stubMember(first, 'read', () => () => 'local', 'get');

    const second = render(first).componentInstance;
    const before = Object.getOwnPropertyDescriptor(params, 'read');
    ngMocks.stub(params, second);

    expect(Object.getOwnPropertyDescriptor(params, 'read')).toEqual(
      before,
    );
  });

  it('keeps an unscheduled getter when a second factory observes a replaced setter', async () => {
    const source = MockRenderFactory('', [], {
      configureTestBed: false,
    });
    const render = MockRenderFactory('{{ read() }}', ['read'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    render.configureTestBed();
    const params = { read: () => 'original' };
    const first = source(params).componentInstance;
    ngMocks.stubMember(first, 'read', () => undefined, 'set');

    // The getter still points at params. Copying it back would create a cycle.
    const second = render(first);
    await second.whenStable();
    const before = Object.getOwnPropertyDescriptor(params, 'read');
    ngMocks.stub(params, second.componentInstance);

    expect(Object.getOwnPropertyDescriptor(params, 'read')).toEqual(
      before,
    );
    params.read = () => 'updated';
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('keeps an unscheduled setter when a second factory observes a replaced getter', async () => {
    const source = MockRenderFactory('', [], {
      configureTestBed: false,
    });
    const render = MockRenderFactory('{{ read() }}', ['read'], {
      configureTestBed: false,
    });
    source.configureTestBed();
    render.configureTestBed();
    const params = { read: () => 'original' };
    const first = source(params).componentInstance;
    ngMocks.stubMember(first, 'read', () => () => 'local', 'get');

    // The first factory forwards read without scheduling it. The second observes its remaining setter.
    const second = render(first);
    await second.whenStable();
    const before = Object.getOwnPropertyDescriptor(params, 'read');
    ngMocks.stub(params, second.componentInstance);

    expect(Object.getOwnPropertyDescriptor(params, 'read')).toEqual(
      before,
    );
    expect(ngMocks.formatText(second)).toBe('local');
  });

  it('keeps a copied parameter binding live after destroying the original fixture', async () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    const params = { value: 'initial' };
    const first = render(params);
    const copy = { value: '' };
    ngMocks.stub(copy, params);
    const second = render(copy);
    await second.whenStable();
    first.destroy();
    await second.whenStable();

    params.value = 'updated';
    await second.whenStable();
    expect(copy.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('keeps scheduling after stubbing a parameter directly', async () => {
    const params = { value: 'initial' };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();

    ngMocks.stubMember(params, 'value', 'first');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('first');

    params.value = 'second';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('schedules a stubbed input and subsequent wrapper writes', async () => {
    const fixture = MockRender(TargetComponent);
    await fixture.whenStable();

    ngMocks.stubMember(fixture.componentInstance, 'value', 'first');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('first');

    fixture.componentInstance.value = 'second';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('preserves scheduled parameters after retrieving a callable stub', async () => {
    const params = { read: () => 'initial' };
    const fixture = MockRender('{{ read() }}', params);
    await fixture.whenStable();

    const read = () => 'stubbed';
    ngMocks.stubMember(params, 'read', read);
    expect(ngMocks.stub(params, 'read')).toBe(read);
    expect(ngMocks.stub(fixture.componentInstance, 'read')).toBe(
      read,
    );
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('stubbed');

    params.read = () => 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps scheduling after stubbing an accessor parameter directly', async () => {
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

    ngMocks.stubMember(params, 'value', 'first');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('first');

    params.value = 'second';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('schedules writes through the original name of an aliased input', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const fixture = MockRender(ActionComponent);
    await fixture.whenStable();

    fixture.componentInstance.current = 'updated';
    expect(fixture.point.componentInstance.current).toBeNull();
    await fixture.whenStable();

    expect(ngMocks.input(fixture.point, 'action')).toBe('updated');
  });

  it('keeps an emitted function as data when a scheduled input uses a copied setter', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const params: { action?: Action; alias?: Action } = {
      action: undefined,
      alias: undefined,
    };
    const fixture = MockRender(ActionComponent, params);
    const wrapper = fixture.componentInstance;
    const alias = Object.getOwnPropertyDescriptor(wrapper, 'alias')!;
    const target = fixture.point.componentInstance;

    // Only action is scheduled. Its new setter writes through the unscheduled alias.
    ngMocks.stubMember(wrapper, 'action', alias.set!, 'set');
    target.changed.emit(payload);
    expect(params.action).toBeUndefined();
    expect(params.alias).toBe(payload);
    expect(wrapper.alias).toBe(payload);

    ngMocks.stubMember(wrapper, 'action', alias.get!, 'get');
    await fixture.whenStable();
    expect(target.current).toBe(payload);
    target.changed.emit('next');
    await fixture.whenStable();
    expect(calls).toEqual([]);
    expect(params.alias).toBe('next');
    expect(target.current).toBe('next');
  });

  it('recognizes a former payload assigned to a scheduled input as a callback', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { action?: Action } = { action: undefined };
    const fixture = MockRender(ActionComponent, params);
    const target = fixture.point.componentInstance;

    target.changed.emit(handler);
    await fixture.whenStable();
    expect(target.current).toBe(handler);
    target.changed.emit('replacement');
    await fixture.whenStable();
    expect(calls).toEqual([]);
    expect(target.current).toBe('replacement');

    params.action = handler;
    await fixture.whenStable();
    expect(target.current).toBe(handler);
    target.changed.emit('next');
    expect(calls).toEqual(['next']);
    expect(params.action).toBe(handler);
  });

  it('recognizes a former payload assigned to a class method as a callback', async () => {
    class Params {
      public action(): void {}
    }

    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { action?: Action } = new Params();
    const render = MockRenderFactory(ActionComponent, ['action']);
    const fixture = render(params);
    const target = fixture.point.componentInstance;
    params.action = undefined;

    target.changed.emit(handler);
    await fixture.whenStable();
    expect(target.current).toBe(handler);
    target.changed.emit('replacement');
    await fixture.whenStable();
    expect(calls).toEqual([]);
    expect(target.current).toBe('replacement');

    params.action = handler;
    await fixture.whenStable();
    target.changed.emit('next');
    expect(calls).toEqual(['next']);
    expect(params.action).toBe(handler);
  });

  it('stores an emitted function on the child when it shadows a scheduled input', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const parent: { action?: Action } = { action: 'parent' };
    const factory = MockRenderFactory(ActionComponent, ['action']);
    const first = factory(parent);
    const child: typeof parent = Object.create(parent);
    const second = factory(child);

    second.point.componentInstance.changed.emit(payload);
    await second.whenStable();
    expect(first.point.componentInstance.current).toBe('parent');
    expect(second.point.componentInstance.current).toBe(payload);

    second.point.componentInstance.changed.emit('child');
    await second.whenStable();
    expect(calls).toEqual([]);
    expect(parent.action).toBe('parent');
    expect(second.point.componentInstance.current).toBe('child');
  });

  it('shadows an emitted function inherited from a sealed parent without calling it', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const parent: { action?: Action } = Object.seal({
      action: undefined,
    });
    const child: typeof parent = Object.create(parent);
    const factory = MockRenderFactory(ActionComponent, ['action']);
    const first = factory(parent);
    const second = factory(child);

    // The inherited function is the parent's last event.
    first.point.componentInstance.changed.emit(payload);
    expect(child.action).toBe(payload);
    second.point.componentInstance.changed.emit('child');
    await second.whenStable();
    expect(calls).toEqual([]);
    expect(parent.action).toBe(payload);
    expect(child.action).toBe('child');
    expect(second.point.componentInstance.current).toBe('child');
  });

  it('keeps an inherited event separate from an explicit child callback', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const parent: { stored: Action; action: Action } = {
      stored: 'initial',
      get action(): Action {
        return this.stored;
      },
      set action(value: Action) {
        this.stored = value;
      },
    };
    const child: typeof parent = Object.create(parent);
    const factory = MockRenderFactory(ActionComponent, ['action']);
    const first = factory(parent);
    const second = factory(child);

    first.point.componentInstance.changed.emit(payload);
    await second.whenStable();
    expect(second.point.componentInstance.current).toBe(payload);
    second.point.componentInstance.changed.emit('child');
    expect(calls).toEqual([]);
    expect(child.action).toBe('child');

    // The same function can be a handler on the child and data on the parent.
    child.action = payload;
    second.point.componentInstance.changed.emit('handled');
    first.point.componentInstance.changed.emit('parent');
    expect(calls).toEqual(['handled']);
    expect(parent.action).toBe('parent');
    expect(child.action).toBe(payload);
  });

  it('inherits a sealed accessor event through an intermediate scheduler', () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const parent: { stored: Action; action: Action } = {
      stored: 'initial',
      get action(): Action {
        return this.stored;
      },
      set action(value: Action) {
        this.stored = value;
      },
    };
    Object.seal(parent);
    const child: typeof parent = Object.create(parent);
    const grandchild: typeof parent = Object.create(child);
    const factory = MockRenderFactory(ActionComponent, ['action']);
    const first = factory(parent);
    const second = factory(grandchild);

    first.point.componentInstance.changed.emit(payload);
    second.point.componentInstance.changed.emit('next');

    expect(calls).toEqual([]);
    expect(grandchild.action).toBe('next');
    expect(child.action).toBe(payload);
    expect(parent.action).toBe(payload);
  });

  it('calls an inherited handler on the instance without changing the derived prototype', () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    let receiver: object | undefined;
    class Base {
      public action(): void {
        receiver = this;
      }
    }
    class Params extends Base {}

    // The base method is locked. Other instances must still inherit it directly.
    Object.seal(Base.prototype);
    const params = new Params();
    const fixture = MockRender(ActionComponent, params);
    fixture.point.componentInstance.changed.emit('event');

    expect(receiver === params).toBe(true);
    expect(
      Object.getOwnPropertyDescriptor(Params.prototype, 'action'),
    ).toBeUndefined();
  });

  it('keeps an emitted function as data when a live copy receives the next event', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const source: { action?: Action } = { action: undefined };
    const target: { action?: Action } = { action: undefined };
    const factory = MockRenderFactory(ActionComponent, ['action']);
    const first = factory(source);
    const second = factory(target);
    ngMocks.stub(target, source);

    first.point.componentInstance.changed.emit(handler);
    await second.whenStable();
    expect(second.point.componentInstance.current).toBe(handler);
    second.point.componentInstance.changed.emit('replacement');
    await second.whenStable();
    expect(calls).toEqual([]);
    expect(first.point.componentInstance.current).toBe('replacement');
    expect(target.action).toBe('replacement');

    // Installing the same function explicitly makes it a handler on both sides.
    target.action = handler;
    await second.whenStable();
    first.point.componentInstance.changed.emit('handled');
    expect(calls).toEqual(['handled']);
  });

  it('keeps a function as data when a scheduled parameter is copied under another name', async () => {
    @Component({
      selector: 'target-aliased-action',
      standalone: false,
      template: '',
    })
    class AliasComponent {
      @Input('alias') public current?: Action;
      @Output('alias') public changed = new EventEmitter<Action>();
    }

    TestBed.configureTestingModule({
      declarations: [ActionComponent, AliasComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const source: { action?: Action } = { action: undefined };
    const target: { alias?: Action } = { alias: undefined };
    const render = MockRenderFactory(ActionComponent, ['action']);
    const copy = MockRenderFactory(AliasComponent, ['alias']);
    render.configureTestBed();
    copy.configureTestBed();
    const first = render(source);

    // Both names use the same stored value and receive events in turn.
    const action = Object.getOwnPropertyDescriptor(source, 'action')!;
    ngMocks.stubMember(target, 'alias', action.get!, 'get');
    ngMocks.stubMember(target, 'alias', action.set!, 'set');
    const second = copy(target);
    first.point.componentInstance.changed.emit(handler);
    await second.whenStable();
    expect(second.point.componentInstance.current).toBe(handler);
    second.point.componentInstance.changed.emit('replacement');
    await first.whenStable();
    expect(calls).toEqual([]);
    expect(first.point.componentInstance.current).toBe('replacement');
    expect(target.alias).toBe('replacement');

    target.alias = handler;
    await first.whenStable();
    first.point.componentInstance.changed.emit('handled');
    expect(calls).toEqual(['handled']);
  });

  it('tracks a payload at a scheduled setter copied onto another wrapper', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const payload = (value: string) => calls.push(value);
    const source: { action?: Action } = { action: undefined };
    const target: { action?: Action } = { action: undefined };
    const render = MockRenderFactory(ActionComponent, ['action']);
    const first = render(source);
    const second = render(target);
    const action = Object.getOwnPropertyDescriptor(source, 'action')!;

    // The second wrapper still reads target, but writes directly to source.
    ngMocks.stubMember(
      second.componentInstance,
      'action',
      action.set!,
      'set',
    );
    second.point.componentInstance.changed.emit(payload);
    await first.whenStable();
    expect(first.point.componentInstance.current).toBe(payload);
    expect(target.action).toBeUndefined();
    first.point.componentInstance.changed.emit('next');
    await first.whenStable();
    expect(calls).toEqual([]);
    expect(source.action).toBe('next');
  });

  it('keeps an emitted function as data when the original receives the next event', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const source: { action?: Action } = { action: undefined };
    const factory = MockRenderFactory(ActionComponent, ['action']);
    const first = factory(source);
    const target: { action?: Action } = { action: undefined };
    ngMocks.stub(target, source);
    const second = factory(target);

    second.point.componentInstance.changed.emit(handler);
    await first.whenStable();
    expect(first.point.componentInstance.current).toBe(handler);
    first.point.componentInstance.changed.emit('replacement');
    await first.whenStable();
    expect(calls).toEqual([]);
    expect(second.point.componentInstance.current).toBe(
      'replacement',
    );
    expect(source.action).toBe('replacement');
  });

  it('preserves an earlier output when a second fixture starts observing the input', async () => {
    @Component({
      selector: 'target-output-only',
      standalone: false,
      template: '',
    })
    class OutputOnlyComponent {
      @Output() public action = new EventEmitter<Action>();
    }

    TestBed.configureTestingModule({
      declarations: [ActionComponent, OutputOnlyComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { action?: Action } = { action: undefined };
    const emit = MockRenderFactory(OutputOnlyComponent, ['action']);
    const observe = MockRenderFactory(ActionComponent, ['action']);
    emit.configureTestBed();
    observe.configureTestBed();
    const first = emit(params);
    first.point.componentInstance.action.emit(handler);

    const second = observe(params);
    await second.whenStable();
    expect(second.point.componentInstance.current).toBe(handler);
    second.point.componentInstance.changed.emit('next');
    await second.whenStable();
    expect(calls).toEqual([]);
    expect(params.action).toBe('next');
  });

  it('reinstalls a callback on a wrapper passed as parameters to another fixture', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const source = MockRenderFactory(ActionComponent);
    const render = MockRenderFactory(ActionComponent, ['action']);
    source.configureTestBed();
    render.configureTestBed();
    const first = source<{
      action: Action;
      current: Action;
      changed: EventEmitter<Action>;
    }>();
    const params = first.componentInstance;
    const second = render(params);
    const output = second.point.componentInstance.changed;

    output.emit(handler);
    await second.whenStable();
    expect(second.point.componentInstance.current).toBe(handler);
    params.action = handler;
    output.emit('handled');
    expect(calls).toEqual(['handled']);
    expect(params.action).toBe(handler);
  });

  it('keeps a function payload when the wrapper ignores a write to name', async () => {
    @Component({
      selector: 'target-name',
      standalone: false,
      template: '',
    })
    class NameComponent {
      @Input('name') public current?: Action;
      @Output('name') public changed = new EventEmitter<Action>();
    }

    TestBed.configureTestingModule({
      declarations: [NameComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { name?: Action } = { name: undefined };
    const fixture = MockRender(NameComponent, params);
    const output = fixture.point.componentInstance.changed;

    output.emit(handler);
    await fixture.whenStable();
    expect(params.name).toBe(handler);
    ngMocks.stubMember(
      fixture.componentInstance,
      'name',
      () => undefined,
      'set',
    );
    output.emit('ignored');
    output.emit('again');
    expect(calls).toEqual([]);
    expect(params.name).toBe(handler);
  });

  it('reinstalls a callback through a scheduled setter after replacing its getter', () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const params: { action?: Action } = { action: undefined };
    const fixture = MockRender(ActionComponent, params);
    const mirror: { action?: Action } = { action: undefined };
    ngMocks.stub(mirror, params);
    ngMocks.stubMember(params, 'action', () => mirror.action, 'get');
    const output = fixture.point.componentInstance.changed;

    output.emit(handler);
    expect(params.action).toBe(handler);
    params.action = handler;
    output.emit('handled');
    expect(calls).toEqual(['handled']);
    expect(params.action).toBe(handler);
  });

  it('keeps an emitted function as data when the input setter ignores a write', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    let current: Action | undefined;
    const params = {
      get action(): Action | undefined {
        return current;
      },
      set action(value: Action | undefined) {
        if (value !== 'ignore') {
          current = value;
        }
      },
    };
    const fixture = MockRender(ActionComponent, params);
    const output = fixture.point.componentInstance.changed;

    output.emit(handler);
    params.action = 'ignore';
    await fixture.whenStable();
    expect(current).toBe(handler);
    output.emit('next');
    expect(calls).toEqual([]);
    expect(current).toBe('next');
  });

  it('schedules replacement of an inferred prototype callback', async () => {
    class Params {
      public label(): string {
        return 'initial';
      }
    }

    const params = new Params();
    const factory = MockRenderFactory('{{ label() }}');
    const fixture = factory(params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params.label = () => 'updated';
    await fixture.whenStable();
    expect(fixture.componentInstance.label()).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('observes writes through an accessor on a sealed prototype', async () => {
    let value = 'initial';
    class Params {
      public get value(): string {
        return value;
      }

      public set value(next: string) {
        value = next;
      }
    }

    // The prototype is locked, but the instance can still wrap its setter.
    Object.seal(Params.prototype);
    const params = new Params();
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    fixture.componentInstance.value = 'updated';
    await fixture.whenStable();
    expect(value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('keeps the params receiver when accessor functions shadow bind', async () => {
    let value = 'initial';
    let reader: object | undefined;
    const writers: object[] = [];
    const params = {
      get value() {
        reader = this;
        return value;
      },
      set value(next: string) {
        writers.push(this);
        value = next;
      },
    };
    const descriptor = Object.getOwnPropertyDescriptor(
      params,
      'value',
    )!;
    // Accessors can carry their own metadata just like output callbacks.
    Object.defineProperty(descriptor.get!, 'bind', {
      value: 'metadata',
    });
    Object.defineProperty(descriptor.set!, 'bind', {
      value: 'metadata',
    });

    const fixture = MockRender(TargetComponent, params, false);
    expect(reader).toBeUndefined();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(reader === params).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params.value = 'direct';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('direct');

    fixture.componentInstance.value = 'proxy';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('proxy');
    expect(writers.length).toBe(2);
    expect(writers[0] === params).toBe(true);
    expect(writers[1] === params).toBe(true);
  });

  it('schedules a numeric input alias in the generated template', async () => {
    TestBed.configureTestingModule({
      declarations: [NumericComponent],
    });
    const keys: Array<0> = [0];
    const render = MockRenderFactory(NumericComponent, keys);
    const params = { 0: 'initial' };
    const fixture = render(params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params[0] = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('schedules a replacement getter for an explicit numeric binding', async () => {
    const keys: Array<0> = [0];
    const render = MockRenderFactory('{{ this[0] }}', keys);
    const params = { 0: 'initial' };
    const fixture = render(params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    // The numeric binding and the string property name identify the same field.
    ngMocks.stubMember(params, 0, () => 'updated', 'get');
    await fixture.whenStable();
    expect(fixture.componentInstance[0]).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('schedules a template update when a symbol parameter changes', async () => {
    const key = Symbol('value');
    const params = { key, [key]: 'initial' };
    const fixture = MockRender('{{ this[key] }}', params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params[key] = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('schedules changes through a symbol accessor on the params prototype', async () => {
    const key = Symbol('value');
    // Keep the backing value outside params so only the accessor can schedule a check.
    let value = 'initial';
    class Params {
      public readonly key = key;

      public get [key](): string {
        return value;
      }

      public set [key](next: string) {
        value = next;
      }
    }

    const params = new Params();
    const fixture = MockRender('{{ this[key] }}', params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params[key] = 'updated';
    await fixture.whenStable();
    expect(fixture.componentInstance[key]).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('observes symbol parameters when a factory infers its bindings', async () => {
    const key = Symbol('value');
    const params = { key, [key]: 'initial' };
    const factory = MockRenderFactory('{{ this[key] }}');
    const fixture = factory(params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params[key] = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('schedules changes to the implicit input of a rendered pipe', async () => {
    TestBed.configureTestingModule({ declarations: [EchoPipe] });
    const params = { $implicit: 'initial' };
    const fixture = MockRender(EchoPipe, params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params.$implicit = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('reuses one setter without consulting destroyed fixtures', async () => {
    const params = { value: 'initial' };
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    const setter = Object.getOwnPropertyDescriptor(
      params,
      'value',
    )?.set;
    const second = factory(params);
    expect(
      Object.getOwnPropertyDescriptor(params, 'value')?.set,
    ).toBe(setter);
    first.destroy();

    const view = first.componentRef.hostView;
    let reads = 0;
    Object.defineProperty(first.componentRef, 'hostView', {
      configurable: true,
      get: () => {
        reads += 1;
        return view;
      },
    });

    params.value = 'updated';
    await second.whenStable();
    expect(reads).toBe(0);
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('keeps observing params through a wrapper after its fixture is destroyed', async () => {
    const params = { value: 'initial' };
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    const second = factory(first.componentInstance);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('initial');

    first.destroy();
    await second.whenStable();
    params.value = 'updated';
    await second.whenStable();

    expect(second.componentInstance.value).toBe('updated');
    expect(second.point.componentInstance.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('schedules a direct wrapper write without changing a sealed parameter descriptor', async () => {
    const params = Object.seal({ value: 'initial' });
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();

    // The sealed property cannot notify Angular, but the wrapper can.
    fixture.componentInstance.value = 'updated';
    await fixture.whenStable();

    expect(params.value).toBe('updated');
    expect(
      Object.getOwnPropertyDescriptor(params, 'value')?.set,
    ).toBeUndefined();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('starts observing a read-only parameter made writable by a stub', async () => {
    const params = { value: 'initial' };
    Object.defineProperty(params, 'value', { writable: false });
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    await first.whenStable();

    ngMocks.stubMember(params, 'value', 'initial');
    const second = factory(params);
    await second.whenStable();
    params.value = 'updated';
    await second.whenStable();

    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('updates both live fixtures after a wrapper writes to shared sealed params', async () => {
    const params = Object.seal({ value: 'initial' });
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    const second = factory(params);
    await second.whenStable();

    first.componentInstance.value = 'updated';
    await second.whenStable();

    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('notifies a fixture once when a write crosses two wrappers', async () => {
    const params = { value: 'initial' };
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    const second = factory(first.componentInstance);
    await second.whenStable();
    const detector = second.changeDetectorRef;
    const mark = detector.markForCheck.bind(detector);
    let checks = 0;
    ngMocks.stubMember(detector, 'markForCheck', () => {
      checks += 1;
      mark();
    });

    second.componentInstance.value = 'updated';
    expect(checks).toBe(1);
    await second.whenStable();

    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('schedules wrapper writes when the original parameter is sealed', async () => {
    const params = Object.seal({ value: 'initial' });
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    const second = factory(first.componentInstance);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('initial');

    first.destroy();
    await second.whenStable();
    // The sealed property stays writable. Only the wrapper can observe the write.
    second.componentInstance.value = 'updated';
    await second.whenStable();

    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('observes params through a wrapper getter after replacing its setter', async () => {
    const params = { value: 'initial' };
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    ngMocks.stubMember(
      first.componentInstance,
      'value',
      () => undefined,
      'set',
    );
    const second = factory(first.componentInstance);
    await second.whenStable();

    first.destroy();
    await second.whenStable();
    second.componentInstance.value = 'ignored';
    await second.whenStable();
    expect(params.value).toBe('initial');
    expect(ngMocks.formatText(second)).toBe('initial');

    params.value = 'updated';
    await second.whenStable();
    expect(second.componentInstance.value).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('schedules a replacement wrapper setter that bypasses the parameter setter', async () => {
    let current = 'initial';
    const params = {
      get value() {
        return current;
      },
      set value(next: string) {
        current = next;
      },
    };
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    ngMocks.stubMember(
      first.componentInstance,
      'value',
      next => {
        current = `local:${next}`;
      },
      'set',
    );
    const second = factory(first.componentInstance);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('initial');

    first.destroy();
    await second.whenStable();
    second.componentInstance.value = 'updated';
    await second.whenStable();

    expect(params.value).toBe('local:updated');
    expect(ngMocks.formatText(second)).toBe('local:updated');
  });

  it('schedules accessors without reading their function metadata', async () => {
    let reads = 0;
    let current = 'initial';
    const params = { value: '' };
    const getter = () => current;
    const setter = (next: string) => {
      current = next;
    };
    Object.defineProperty(getter, 'name', {
      get: () => {
        reads += 1;
        return 'getter';
      },
    });
    Object.defineProperty(setter, 'length', {
      get: () => {
        reads += 1;
        return 1;
      },
    });
    Object.defineProperty(params, 'value', {
      get: getter,
      set: setter,
    });

    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    params.value = 'updated';
    await fixture.whenStable();

    expect(ngMocks.formatText(fixture)).toBe('updated');
    expect(reads).toBe(0);
  });

  it('schedules direct parameter writes after replacing the setter', async () => {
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
    const getter = Object.getOwnPropertyDescriptor(
      params,
      'value',
    )?.get;
    const setter = (next: string) => {
      current = `stubbed:${next}`;
    };
    let reads = 0;
    Object.defineProperty(setter, 'name', {
      get: () => {
        reads += 1;
        return 'setter';
      },
    });
    ngMocks.stubMember(params, 'value', setter, 'set');

    params.value = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('stubbed:updated');
    expect(reads).toBe(0);
    expect(
      Object.getOwnPropertyDescriptor(params, 'value')?.get,
    ).toBe(getter);
    expect(ngMocks.stub(params, 'value', 'set')).toBe(setter);
  });

  it('keeps the supplied setter when copying a scheduled stub', async () => {
    const params = { value: 'initial' };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const writes: string[] = [];
    const setter = (next: string) => {
      writes.push(next);
    };
    ngMocks.stubMember(params, 'value', setter, 'set');
    const copy = ngMocks.stub({ value: '' }, params);

    expect(ngMocks.stub(copy, 'value', 'set')).toBe(setter);
    copy.value = 'copied';
    expect(writes).toEqual(['copied']);
  });

  it('schedules a generated setter added after its getter', async () => {
    const params = { value: 'initial' };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    ngMocks.stub(params, 'value', 'get');
    const setter = ngMocks.stub(params, 'value', 'set');

    params.value = 'updated';
    await fixture.whenStable();

    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
    expect(ngMocks.stub(params, 'value', 'set')).toBe(setter);
  });

  it('pairs a reinstalled generated setter with a later getter on a scheduled input', async () => {
    const params = { value: 'initial' };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const setter = ngMocks.stub(params, 'value', 'set');
    ngMocks.stubMember(params, 'value', setter, 'set');
    ngMocks.stub(params, 'value', 'get');

    params.value = 'updated';
    await fixture.whenStable();

    expect(params.value).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('updated');
    expect(ngMocks.stub(params, 'value', 'set')).toBe(setter);
  });

  it('isolates copied generated accessors after scheduling their setter', async () => {
    const params = { value: 'initial' };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    const source = { value: '' };
    ngMocks.stub(source, 'value', 'get');
    ngMocks.stub(source, 'value', 'set');
    source.value = 'first';
    ngMocks.stub(params, source);

    const copy = ngMocks.stub({ value: '' }, params);
    copy.value = 'second';
    expect(copy.value).toBe('second');
    expect(params.value).toBe('first');
    expect(source.value).toBe('first');
  });

  it('schedules writes through a copied parameter accessor without reading its getter during setup', async () => {
    const params = { value: 'initial' };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    let reads = 0;
    let current = 'initial';
    ngMocks.stub(params, {
      get value() {
        reads += 1;
        return current;
      },
      set value(next: string) {
        current = next;
      },
    });
    expect(reads).toBe(0);

    params.value = 'copied';
    await fixture.whenStable();

    expect(current).toBe('copied');
    expect(ngMocks.formatText(fixture)).toBe('copied');
  });

  it('schedules a direct write through a replacement wrapper setter', async () => {
    let current = 'initial';
    const params: { value: string } = {
      get value() {
        return current;
      },
    };
    const fixture = MockRender(TargetComponent, params);
    await fixture.whenStable();
    ngMocks.stubMember(
      fixture.componentInstance,
      'value',
      next => {
        current = `wrapper:${next}`;
      },
      'set',
    );

    fixture.componentInstance.value = 'updated';
    await fixture.whenStable();

    expect(params.value).toBe('wrapper:updated');
    expect(ngMocks.formatText(fixture)).toBe('wrapper:updated');
  });

  it('schedules a direct wrapper write after the parameter setter is replaced', async () => {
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
    ngMocks.stubMember(
      params,
      'value',
      next => {
        current = `stubbed:${next}`;
      },
      'set',
    );

    fixture.componentInstance.value = 'updated';
    await fixture.whenStable();

    expect(params.value).toBe('stubbed:updated');
    expect(ngMocks.formatText(fixture)).toBe('stubbed:updated');
  });

  it('keeps scheduling wrapper writes after replacing the backing setter', async () => {
    let current = 'initial';
    const params = {
      get value() {
        return current;
      },
      set value(next: string) {
        current = next;
      },
    };
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const first = factory(params);
    const second = factory(first.componentInstance);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('initial');

    first.destroy();
    await second.whenStable();
    // The wrapper still forwards writes after the original setter loses its listeners.
    ngMocks.stubMember(
      params,
      'value',
      next => {
        current = `stubbed:${next}`;
      },
      'set',
    );
    second.componentInstance.value = 'updated';
    await second.whenStable();

    expect(params.value).toBe('stubbed:updated');
    expect(ngMocks.formatText(second)).toBe('stubbed:updated');
  });

  it('observes the public alias behind a wrapper field used as a parameter', async () => {
    TestBed.configureTestingModule({
      declarations: [ActionComponent],
    });
    const source = MockRenderFactory(ActionComponent);
    const render = MockRenderFactory('{{ current }}', ['current']);
    source.configureTestBed();
    render.configureTestBed();
    const first = source<{
      action: Action;
      current: Action;
      changed: EventEmitter<Action>;
    }>();
    const params = first.componentInstance;
    const second = render(params);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('');

    first.destroy();
    await second.whenStable();
    params.action = 'updated';
    await second.whenStable();

    expect(second.componentInstance.current).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('schedules declaration inputs with and without a supplied param', async () => {
    const factory = MockRenderFactory(TargetComponent);
    const params = { value: 'initial' };
    const fixture = factory(params);
    const other = factory({});
    await fixture.whenStable();

    expect(ngMocks.formatText(fixture)).toBe('initial');
    expect(ngMocks.formatText(other)).toBe('');
    params.value = 'first';
    other.componentInstance.value = 'second';
    await other.whenStable();

    expect(ngMocks.formatText(fixture)).toBe('first');
    expect(ngMocks.formatText(other)).toBe('second');
  });

  it('schedules the wrapper when a non-enumerable param is not inferred', async () => {
    const factory = MockRenderFactory(TargetComponent);
    const params = { value: 'hidden' };
    Object.defineProperty(params, 'value', { enumerable: false });
    const fixture = factory(params);
    await fixture.whenStable();

    // The implicit binding uses the wrapper's default, as for an omitted param.
    expect(fixture.point.componentInstance.value).toBeNull();
    fixture.componentInstance.value = 'visible';
    await fixture.whenStable();

    expect(ngMocks.formatText(fixture)).toBe('visible');
    expect(
      Object.getOwnPropertyDescriptor(params, 'value')?.value,
    ).toBe('hidden');
  });

  it('schedules a non-enumerable param selected by an explicit binding', async () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);
    const params = { value: 'initial' };
    Object.defineProperty(params, 'value', { enumerable: false });
    const fixture = factory(params);
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('initial');

    params.value = 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
    expect(Object.keys(params)).toEqual([]);
  });

  it('schedules the initial params keys when no binding list is provided', async () => {
    const factory = MockRenderFactory<TargetComponent>(
      '<target-mock-render-factory-zoneless [value]="value"></target-mock-render-factory-zoneless>',
    );
    factory.configureTestBed();
    const params = { value: 'initial' };
    const fixture = factory(params);
    await fixture.whenStable();

    params.value = 'first';
    await fixture.whenStable();

    expect(fixture.componentInstance.value).toEqual('first');
    expect(ngMocks.input(fixture.point, 'value')).toEqual('first');
    expect(ngMocks.formatText(fixture)).toEqual('first');

    fixture.componentInstance.value = 'second';
    await fixture.whenStable();

    expect(params.value).toEqual('second');
    expect(ngMocks.input(fixture.point, 'value')).toEqual('second');
    expect(ngMocks.formatText(fixture)).toEqual('second');
  });

  it('schedules an explicit binding absent from the initial params', async () => {
    const factory = MockRenderFactory<TargetComponent>(
      '<target-mock-render-factory-zoneless [value]="value"></target-mock-render-factory-zoneless>',
      ['value'],
    );
    factory.configureTestBed();
    const params: { value?: string } = {};
    const fixture = factory(params);
    await fixture.whenStable();

    expect(ngMocks.input(fixture.point, 'value')).toBeUndefined();
    expect(ngMocks.formatText(fixture)).toEqual('');

    params.value = 'first';
    await fixture.whenStable();

    expect(ngMocks.input(fixture.point, 'value')).toEqual('first');
    expect(ngMocks.formatText(fixture)).toEqual('first');

    fixture.componentInstance.value = 'second';
    await fixture.whenStable();

    expect(params.value).toEqual('second');
    expect(ngMocks.input(fixture.point, 'value')).toEqual('second');
    expect(ngMocks.formatText(fixture)).toEqual('second');
  });

  it('keeps callback clones bound to params when scheduling their replacement', async () => {
    let receiver: unknown;
    const params = {
      label: 'initial',
      callback() {
        receiver = this;

        return this.label;
      },
    };
    const factory = MockRenderFactory(
      '<target-mock-render-factory-zoneless [value]="callback()"></target-mock-render-factory-zoneless>',
      ['label', 'callback'],
    );
    factory.configureTestBed();
    const fixture = factory(params);
    await fixture.whenStable();
    const callback = fixture.componentInstance.callback;

    expect(callback).not.toBe(params.callback);
    expect(fixture.componentInstance.callback).toBe(callback);
    expect(receiver).toBe(params);
    expect(ngMocks.formatText(fixture)).toEqual('initial');

    params.label = 'first';
    await fixture.whenStable();

    expect(fixture.componentInstance.callback).toBe(callback);
    expect(receiver).toBe(params);
    expect(ngMocks.input(fixture.point, 'value')).toEqual('first');
    expect(ngMocks.formatText(fixture)).toEqual('first');

    fixture.componentInstance.callback = function (this: {
      label: string;
    }) {
      receiver = this;

      return `updated:${this.label}`;
    };
    await fixture.whenStable();

    expect(fixture.componentInstance.callback).not.toBe(callback);
    expect(fixture.componentInstance.callback).not.toBe(
      params.callback,
    );
    expect(receiver).toBe(params);
    expect(ngMocks.input(fixture.point, 'value')).toEqual(
      'updated:first',
    );
    expect(ngMocks.formatText(fixture)).toEqual('updated:first');
  });

  it('leaves unselected params to explicit change detection', async () => {
    const factory = MockRenderFactory(
      '<target-mock-render-factory-zoneless [value]="unselected"></target-mock-render-factory-zoneless>',
      ['selected'],
    );
    factory.configureTestBed();
    const params = { selected: 'selected', unselected: 'initial' };
    const fixture = factory(params);
    await fixture.whenStable();

    params.unselected = 'updated';
    await fixture.whenStable();

    expect(fixture.componentInstance.unselected).toEqual('updated');
    expect(ngMocks.input(fixture.point, 'value')).toEqual('initial');
    expect(ngMocks.formatText(fixture)).toEqual('initial');

    fixture.detectChanges();

    expect(ngMocks.input(fixture.point, 'value')).toEqual('updated');
    expect(ngMocks.formatText(fixture)).toEqual('updated');
  });

  it('does not add later params keys to the initial scheduling and proxy set', async () => {
    const params: { later?: string; readValue(): string } = {
      readValue() {
        return this.later ?? 'initial';
      },
    };
    const factory = MockRenderFactory(
      '<target-mock-render-factory-zoneless [value]="readValue()"></target-mock-render-factory-zoneless>',
    );
    factory.configureTestBed();
    const fixture = factory(params);
    await fixture.whenStable();

    params.later = 'updated';
    await fixture.whenStable();

    expect(fixture.componentInstance.later).toBeUndefined();
    expect(ngMocks.input(fixture.point, 'value')).toEqual('initial');
    expect(ngMocks.formatText(fixture)).toEqual('initial');

    // The existing callback can read the new params key during an explicit check.
    fixture.detectChanges();

    expect(ngMocks.input(fixture.point, 'value')).toEqual('updated');
    expect(ngMocks.formatText(fixture)).toEqual('updated');
  });

  it('leaves deep mutations to explicit change detection', async () => {
    const factory = MockRenderFactory(
      '<target-mock-render-factory-zoneless [value]="state.value"></target-mock-render-factory-zoneless>',
    );
    factory.configureTestBed();
    const params = { state: { value: 'initial' } };
    const fixture = factory(params);
    await fixture.whenStable();

    params.state.value = 'updated';
    await fixture.whenStable();

    expect(fixture.componentInstance.state).toBe(params.state);
    expect(ngMocks.input(fixture.point, 'value')).toEqual('initial');
    expect(ngMocks.formatText(fixture)).toEqual('initial');

    fixture.detectChanges();

    expect(ngMocks.input(fixture.point, 'value')).toEqual('updated');
    expect(ngMocks.formatText(fixture)).toEqual('updated');
  });
});
