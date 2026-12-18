import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockInstance, ngMocks } from 'ng-mocks';

@Component({
  selector: 'child-14924',
  template: '',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class Child {
  public field = '';

  public echo(): string {
    return 'real';
  }
}

@Component({
  template: '<child-14924></child-14924>',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class Parent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:setting keys', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  afterEach(() => ngMocks.autoSpy('reset'));

  it('uses a nested factory key for a setting added directly to the injected spy', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('result');
      const spy = (): string => Reflect.get(spy, key) || 'initial';
      return Object.assign(spy, { config: { key } });
    });
    const seed = ngMocks.get(Child);
    const spy = ngMocks.stub<{ config: { key: symbol } }>(
      seed,
      'echo',
    );
    Reflect.set(spy, spy.config.key, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo()).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('finds a private key inside a later branch of cyclic settings', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('result');
      const values = {};
      const config = { values, options: { keys: { key } } };
      Object.assign(config, { self: config });
      return Object.assign(
        () => Reflect.get(values, key) || 'initial',
        { config },
      );
    });
    const seed = ngMocks.get(Child);
    type Echo = {
      config: { values: object; options: { keys: { key: symbol } } };
    };
    const { config } = ngMocks.stub<Echo>(seed, 'echo');
    Reflect.set(config.values, config.options.keys.key, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo()).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('uses a key from a record stored under a factory-local symbol', () => {
    ngMocks.autoSpy(() => {
      const slot = Symbol('slot');
      const key = Symbol('key');
      const rows = new Map<symbol, string>();
      return Object.assign(() => rows.get(key) || 'initial', {
        rows,
        [slot]: { key },
      });
    });
    const seed = ngMocks.get(Child);
    const spy = ngMocks.stub<{ rows: Map<symbol, string> }>(
      seed,
      'echo',
    );
    const slot = Object.getOwnPropertySymbols(spy)[0];
    spy.rows.set(Reflect.get(spy, slot).key, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo()).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('uses a private key stored under a shared symbol', () => {
    const slot = Symbol('slot');
    ngMocks.autoSpy(() => {
      const local = Symbol('local');
      const key = Symbol('result');
      const config = {};
      return Object.assign(
        () => Reflect.get(config, key) || 'initial',
        { [slot]: local, [local]: key, config },
      );
    });
    const seed = ngMocks.get(Child);
    const spy = ngMocks.stub<{ config: object }>(seed, 'echo');
    Reflect.set(
      spy.config,
      Reflect.get(spy, Reflect.get(spy, slot)),
      'edited',
    );
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo()).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('uses named keys from a later sibling when private fields change order', () => {
    let reverse = false;
    ngMocks.autoSpy(() => {
      const first = Symbol('first');
      const second = Symbol('second');
      const config = reverse
        ? { [second]: 'B', [first]: 'A' }
        : { [first]: 'A', [second]: 'B' };
      const keys = { first, second };
      return Object.assign(
        () => config[first] + '/' + config[second],
        { config, keys },
      );
    });
    const seed = ngMocks.get(Child);
    reverse = true;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('A/B');
    expect(child.echo()).toBe('A/B');
    expect(seed.echo()).toBe('A/B');
  });

  it('pairs the remaining field and map entry after matching the named private key', () => {
    let reverse = false;
    ngMocks.autoSpy(() => {
      const first = Symbol('first');
      const second = Symbol('second');
      const config = reverse
        ? { [second]: 'B', [first]: 'A' }
        : { [first]: 'A', [second]: 'B' };
      const last = Symbol('last');
      const rows = new Map<symbol, string>();
      if (reverse) {
        rows.set(last, 'C');
        rows.set(first, 'A');
      } else {
        rows.set(first, 'A');
        rows.set(last, 'C');
      }
      return Object.assign(
        () => config[first] + '/' + config[second],
        { first, config, rows, lastRow: () => rows.get(last) },
      );
    });
    const seed = ngMocks.get(Child);
    reverse = true;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      expect(
        ngMocks
          .stub<{ lastRow(): string }>(instance, 'echo')
          .lastRow(),
      ).toBe('C');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('A/B');
    expect(child.echo()).toBe('A/B');
    expect(seed.echo()).toBe('A/B');
  });

  it('uses the named key fields when private map entries change order', () => {
    let reverse = false;
    ngMocks.autoSpy(() => {
      const first = Symbol('first');
      const second = Symbol('second');
      const rows = new Map<symbol, string>();
      if (reverse) {
        rows.set(second, 'B');
        rows.set(first, 'A');
      } else {
        rows.set(first, 'A');
        rows.set(second, 'B');
      }
      return Object.assign(
        () => rows.get(first) + '/' + rows.get(second),
        { first, second, rows },
      );
    });
    const seed = ngMocks.get(Child);
    reverse = true;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('A/B');
    expect(seed.echo()).toBe('A/B');
  });

  it('does not pair a missing registry key with a factory-local symbol', () => {
    const shared = Symbol.for('shared');
    let include = true;
    ngMocks.autoSpy(() => {
      const local = Symbol('local');
      const config = include
        ? { [shared]: 'shared', [local]: 'private' }
        : { [local]: 'private' };
      return Object.assign(() => config[local], { config });
    });
    const seed = ngMocks.get(Child);
    include = false;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('private');
    expect(seed.echo()).toBe('private');
  });

  it('uses the factory key on a nested record assigned after injection', () => {
    interface Config {
      result?: object;
    }
    ngMocks.autoSpy(() => {
      const key = Symbol('result');
      const config: Config = {};
      return Object.assign(
        () => config.result && Reflect.get(config.result, key),
        { key, config },
      );
    });
    const seed = ngMocks.get(Child);
    const spy = ngMocks.stub<{ key: symbol; config: Config }>(
      seed,
      'echo',
    );
    spy.config.result = { [spy.key]: 'edited' };
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('keeps the key captured by each factory on its own settings object', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('result');
      const config = { [key]: 'initial' };
      return Object.assign(() => config[key], { config });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('initial');
    expect(seed.echo()).toBe('initial');
  });

  it('matches shared symbols by identity when the factory changes the field order', () => {
    const shared = Symbol('shared');
    let reverse = false;
    ngMocks.autoSpy(() => {
      const local = Symbol('local');
      const config = reverse
        ? { [local]: 'private', [shared]: 'shared' }
        : { [shared]: 'shared', [local]: 'private' };
      return Object.assign(
        () => config[shared] + '/' + config[local],
        { config },
      );
    });
    const seed = ngMocks.get(Child);
    reverse = true;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('shared/private');
    expect(seed.echo()).toBe('shared/private');
  });

  it('replays a writable custom name and a symbol added after injection', () => {
    const key = Symbol('configured');
    ngMocks.autoSpy(() => {
      const spy = (): string => (key in spy ? spy.name : 'initial');
      Object.defineProperty(spy, 'name', {
        enumerable: true,
        writable: true,
        value: 'original',
      });
      return spy;
    });
    const seed = ngMocks.get(Child);
    const echo = ngMocks.stub<{ name: string }>(seed, 'echo');
    echo.name = 'edited';
    Object.defineProperty(echo, key, { value: true });
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('skips missing descriptors when copying a nested proxy', () => {
    ngMocks.autoSpy(() => {
      const result = new Proxy(
        { label: 'initial', hidden: true },
        {
          getOwnPropertyDescriptor: (target, key) =>
            key === 'hidden'
              ? undefined
              : Object.getOwnPropertyDescriptor(target, key),
        },
      );
      const config = Object.defineProperty({}, 'result', {
        value: result,
      });
      return Object.assign(() => result.label, { config });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('initial');
    expect(seed.echo()).toBe('initial');
  });

  it('replays a setting stored under a symbol on a custom spy', () => {
    const key = Symbol('result');
    ngMocks.autoSpy(() => {
      const result = { label: 'initial' };
      return Object.assign(() => result.label, {
        [key]: result,
        set: (label: string) => (result.label = label),
      });
    });
    const seed = ngMocks.get(Child);
    ngMocks
      .stub<{ set(label: string): void }>(seed, 'echo')
      .set('edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks
        .stub<{ set(label: string): void }>(instance, 'echo')
        .set('local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo).toBe(seed.echo);
    expect(seed.echo()).toBe('edited');
  });

  it('uses a factory key when the first setting is added after injection', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('result');
      const config = {};
      return Object.assign(
        () => Reflect.get(config, key) || 'initial',
        {
          config,
          key,
          set: (label: string) =>
            Object.defineProperty(config, key, { value: label }),
        },
      );
    });
    const seed = ngMocks.get(Child);
    ngMocks
      .stub<{ set(label: string): void }>(seed, 'echo')
      .set('edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('uses a private symbol from a sibling record declared after its collection', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const config = { [key]: true };
      const rows = new Map<symbol, string>();
      return Object.assign(() => rows.get(key), { rows, config });
    });
    const seed = ngMocks.get(Child);
    type Echo = { rows: Map<symbol, string>; config: object };
    const spy = ngMocks.stub<Echo>(seed, 'echo');
    const key = Object.getOwnPropertySymbols(spy.config)[0];
    spy.rows.set(key, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('uses a private symbol from a nested record declared after its collection', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const config = { fields: { [key]: true } };
      const rows = new Map<symbol, string>();
      return Object.assign(() => rows.get(key), { rows, config });
    });
    const seed = ngMocks.get(Child);
    type Echo = {
      rows: Map<symbol, string>;
      config: { fields: object };
    };
    const spy = ngMocks.stub<Echo>(seed, 'echo');
    const key = Object.getOwnPropertySymbols(spy.config.fields)[0];
    spy.rows.set(key, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('keeps both set members when a later record names only one key', () => {
    let reverse = false;
    ngMocks.autoSpy(() => {
      const first = Symbol('first');
      const second = Symbol('second');
      const enabled = new Set(
        reverse ? [second, first] : [first, second],
      );
      return Object.assign(
        () =>
          enabled.has(first) && enabled.has(second)
            ? 'both'
            : 'missing',
        {
          enabled,
          keys: { first },
        },
      );
    });
    const seed = ngMocks.get(Child);
    reverse = true;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('both');
    expect(seed.echo()).toBe('both');
  });

  it('uses the same private symbol in a factory set and an initially empty map', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const keys = new Set([key]);
      const rows = new Map<symbol, string>();
      return Object.assign(() => rows.get(key) || 'initial', {
        keys,
        rows,
      });
    });
    const seed = ngMocks.get(Child);
    type Echo = { rows: Map<symbol, string>; keys: Set<symbol> };
    const spy = ngMocks.stub<Echo>(seed, 'echo');
    spy.rows.set(spy.keys.values().next().value!, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('uses a factory map value as the first key added to another map', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const slot = Symbol('slot');
      const selected = new Map<symbol, symbol>();
      const rows = new Map<symbol, string>();
      selected.set(slot, key);
      return Object.assign(() => rows.get(selected.get(slot)!), {
        selected,
        rows,
        slot,
      });
    });
    const seed = ngMocks.get(Child);
    type Echo = {
      selected: Map<symbol, symbol>;
      rows: Map<symbol, string>;
      slot: symbol;
    };
    const spy = ngMocks.stub<Echo>(seed, 'echo');
    spy.rows.set(spy.selected.get(spy.slot)!, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('preserves a replacement symbol assigned to a factory map after injection', () => {
    const edited = Symbol('edited');
    ngMocks.autoSpy(() => {
      const selected = new Map<string, symbol>();
      selected.set('active', Symbol('initial'));
      return Object.assign(
        () =>
          selected.get('active') === edited ? 'edited' : 'initial',
        { selected },
      );
    });
    const seed = ngMocks.get(Child);
    const spy = ngMocks.stub<{ selected: Map<string, symbol> }>(
      seed,
      'echo',
    );
    spy.selected.set('active', edited);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('links a key from a settings record inside a later map', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const rows = new Map<symbol, string>();
      const options = new Map<string, { key: symbol }>();
      options.set('active', { key });
      return Object.assign(() => rows.get(key) || 'initial', {
        rows,
        options,
      });
    });
    const seed = ngMocks.get(Child);
    type Echo = {
      rows: Map<symbol, string>;
      options: Map<string, { key: symbol }>;
    };
    const spy = ngMocks.stub<Echo>(seed, 'echo');
    spy.rows.set(spy.options.get('active')!.key, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('links a key from a settings record inside a later set', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const rows = new Map<symbol, string>();
      const options = new Set([{ key }]);
      // The map needs the local key before the set is copied.
      return Object.assign(() => rows.get(key) || 'initial', {
        rows,
        options,
      });
    });
    const seed = ngMocks.get(Child);
    type Echo = {
      rows: Map<symbol, string>;
      options: Set<{ key: symbol }>;
    };
    const spy = ngMocks.stub<Echo>(seed, 'echo');
    spy.rows.set(spy.options.values().next().value!.key, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo()).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('matches shared and private map keys independently of their insertion order', () => {
    const slot = Symbol('rows');
    const shared = Symbol('shared');
    let reverse = false;
    ngMocks.autoSpy(() => {
      const local = Symbol('local');
      const rows = new Map<symbol, string>();
      if (reverse) {
        rows.set(local, 'private');
        rows.set(shared, 'shared');
      } else {
        rows.set(shared, 'shared');
        rows.set(local, 'private');
      }
      return Object.assign(
        () => rows.get(shared) + '/' + rows.get(local),
        { [slot]: rows },
      );
    });
    const seed = ngMocks.get(Child);
    reverse = true;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('shared/private');
    expect(seed.echo()).toBe('shared/private');
  });

  it('uses the nested factory key in an initially empty collection', () => {
    ngMocks.autoSpy(() => {
      const config = {
        rows: new Map<symbol, string>(),
        key: Symbol('key'),
      };
      return Object.assign(() => config.rows.get(config.key), {
        config,
      });
    });
    const seed = ngMocks.get(Child);
    type Echo = {
      config: { rows: Map<symbol, string>; key: symbol };
    };
    const { config } = ngMocks.stub<Echo>(seed, 'echo');
    config.rows.set(config.key, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('keeps new hidden fields out of enumerable settings during replay', () => {
    ngMocks.autoSpy(() => {
      const config = {};
      return Object.assign(() => JSON.stringify(config), { config });
    });
    const seed = ngMocks.get(Child);
    type Echo = { config: { label?: string } };
    Object.defineProperty(
      ngMocks.stub<Echo>(seed, 'echo').config,
      'label',
      {
        value: 'hidden',
        writable: true,
      },
    );
    MockInstance(Child, instance => {
      expect(ngMocks.stub<Echo>(instance, 'echo').config.label).toBe(
        'hidden',
      );
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('{}');
    expect(seed.echo()).toBe('{}');
  });

  it('replays a hidden settings record before the late callback runs', () => {
    ngMocks.autoSpy(() => {
      const spy = (): string =>
        Object.prototype.propertyIsEnumerable.call(spy, 'config')
          ? 'visible'
          : 'hidden';
      return Object.assign(spy, { config: {} });
    });
    const seed = ngMocks.get(Child);
    Object.defineProperty(seed.echo, 'config', { enumerable: false });
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('hidden');
    expect(child.echo()).toBe('hidden');
    expect(seed.echo()).toBe('hidden');
  });

  it('retains a callback that changes only the visibility of a setting', () => {
    ngMocks.autoSpy(() => {
      const config = { label: 'public' };
      return Object.assign(() => JSON.stringify(config), { config });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      const { config } = ngMocks.stub<{ config: object }>(
        instance,
        'echo',
      );
      Object.defineProperty(config, 'label', { enumerable: false });
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('{}');
    expect(seed.echo()).toBe('{"label":"public"}');
  });

  it('keeps a non-enumerable setting change local to the rendered child', () => {
    ngMocks.autoSpy(() => {
      const result = { label: 'initial' };
      const config = {};
      Object.defineProperty(config, 'result', { value: result });
      return Object.assign(() => result.label, { config });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = { config: { result: { label: string } } };
      ngMocks.stub<Echo>(instance, 'echo').config.result.label =
        'local';
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('keeps a queue length change when all new slots are empty', () => {
    ngMocks.autoSpy(() => {
      const results: string[] = [];
      return Object.assign(() => String(results.length), { results });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      ngMocks.stub<{ results: string[] }>(
        instance,
        'echo',
      ).results.length = 2;
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('2');
    expect(seed.echo()).toBe('0');
  });

  it('distinguishes a missing key from a different key set to undefined', () => {
    ngMocks.autoSpy(() => {
      const config: { before?: string; after?: string } = {
        before: undefined,
      };
      return Object.assign(
        () => ('after' in config ? 'after' : 'before'),
        { config },
      );
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = { config: { before?: string; after?: string } };
      const { config } = ngMocks.stub<Echo>(instance, 'echo');
      delete config.before;
      config.after = undefined;
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('after');
    expect(seed.echo()).toBe('before');
  });

  it('replays a new setting explicitly set to undefined on the spy', () => {
    ngMocks.autoSpy(() => {
      const spy = (): string =>
        'result' in spy ? 'configured' : 'initial';
      return spy;
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<{ result?: string }>(seed, 'echo').result =
      undefined;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('configured');
    expect(child.echo).toBe(seed.echo);
  });

  it('leaves a hidden setting on the local proxy during replay', () => {
    const key = Symbol('hidden');
    ngMocks.autoSpy(() => {
      const result = { label: 'initial' };
      const config = new Proxy(
        { result, [key]: true },
        {
          getOwnPropertyDescriptor: (target, name) =>
            name === key
              ? undefined
              : Object.getOwnPropertyDescriptor(target, name),
        },
      );
      return Object.assign(() => result.label, { config });
    });
    const seed = ngMocks.get(Child);
    type Echo = { config: { result: { label: string } } };
    const config = ngMocks.stub<Echo>(seed, 'echo').config;
    config.result.label = 'edited';
    // The local proxy still lists the key but hides its descriptor.
    Reflect.deleteProperty(config, key);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      expect(key in ngMocks.stub<Echo>(instance, 'echo').config).toBe(
        true,
      );
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(key in config).toBe(false);
  });
});
