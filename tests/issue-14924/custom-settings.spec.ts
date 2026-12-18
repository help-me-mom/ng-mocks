import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockInstance,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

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
describe('issue-14924:custom spy settings', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  afterEach(() => ngMocks.autoSpy('reset'));

  it('restores nested provider settings after clearing the callback', () => {
    ngMocks.autoSpy(() => {
      const config = { result: { label: 'provided' } };
      return Object.assign(() => config.result.label, { config });
    });
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      type Echo = { config: { result: { label: string } } };
      ngMocks.stub<Echo>(instance, 'echo').config.result.label =
        'initial';
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('provided');
    expect(seed.echo()).toBe('initial');
  });

  it('uses the method of a replacement settings object supplied after injection', () => {
    type Echo = { config: { read: () => string } };
    ngMocks.autoSpy(() => {
      const spy = Object.assign((): string => spy.config.read(), {
        config: { read: () => 'initial' },
      });
      return spy;
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').config = {
      read: () => 'provided',
    };
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.read = () =>
        'local';
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('provided');
    expect(child.echo).toBe(seed.echo);
    expect(seed.echo()).toBe('provided');
  });

  it('lets a late callback read an object returned by the edited custom spy', () => {
    type Echo = { config: { result: { label: string } } };
    ngMocks.autoSpy(() => {
      const config = { result: { label: 'initial' } };
      return Object.assign(() => config.result.label, { config });
    });
    const seed = ngMocks.get(Child);
    const edited = {
      label: 'edited',
      get unused(): string {
        throw new Error('unexpected read');
      },
    };
    ngMocks.stub<Echo>(seed, 'echo').config.result = edited;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      const { result } = ngMocks.stub<Echo>(instance, 'echo').config;
      expect(
        Object.getOwnPropertyDescriptor(result, 'unused')!.get,
      ).toBeDefined();
      ngMocks.stub<Echo>(instance, 'echo').config.result = {
        label: 'local',
      };
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo).toBe(seed.echo);
    expect(seed.echo()).toBe('edited');
    // Keep the matcher from inspecting the throwing getter on the supplied object.
    expect(
      ngMocks.stub<Echo>(seed, 'echo').config.result === edited,
    ).toBe(true);
  });

  it('keeps edits to the custom spy result local to the late callback', () => {
    type Echo = { config: { result: { label: string } } };
    ngMocks.autoSpy(() => {
      const config = { result: { label: 'initial' } };
      return Object.assign(() => config.result.label, { config });
    });
    const seed = ngMocks.get(Child);
    const edited = { label: 'edited' };
    ngMocks.stub<Echo>(seed, 'echo').config.result = edited;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.result.label =
        'local';
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo).toBe(seed.echo);
    expect(edited.label).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('keeps a nested edit on the child when the injected spy is unchanged', () => {
    ngMocks.autoSpy(() => {
      const result = {
        label: 'initial',
        get unused(): string {
          throw new Error('unexpected read');
        },
      };
      const config = { result, results: [result] };
      return Object.assign(() => config.results[0].label, { config });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      // The spy reads the same result through the array.
      type Echo = { config: { result: { label: string } } };
      const { result } = ngMocks.stub<Echo>(instance, 'echo').config;
      result.label = 'local';
      expect(instance.echo()).toBe('local');
      expect(
        Object.getOwnPropertyDescriptor(result, 'unused')!.get,
      ).toBeDefined();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('preserves a nested edit to the injected spy after a late callback replaces the result', () => {
    type Echo = { config: { result: { label: string } } };
    ngMocks.autoSpy(() => {
      const config = { result: { label: 'initial' } };
      return Object.assign(() => config.result.label, { config });
    });
    const seed = ngMocks.get(Child);
    // The injected result changes in place before the child is created.
    ngMocks.stub<Echo>(seed, 'echo').config.result.label = 'edited';
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.result = {
        label: 'local',
      };
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo).toBe(seed.echo);
    expect(child.echo()).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('keeps the local factory closures on a frozen settings record', () => {
    ngMocks.autoSpy(() => {
      let value = 'initial';
      const result = Object.freeze({
        date: new Date(0),
        get label(): string {
          return value;
        },
        set label(label: string) {
          value = label;
        },
      });
      return Object.assign(
        () => result.label + result.date.getTime(),
        { config: { result } },
      );
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = { config: { result: { label: string } } };
      ngMocks.stub<Echo>(instance, 'echo').config.result.label =
        'local';
      expect(instance.echo()).toBe('local0');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    expect(seed.echo()).toBe('initial0');
  });

  it('keeps a deleted custom setting absent in a late callback', () => {
    type Echo = { config: { result: { label?: string } } };
    ngMocks.autoSpy(() => {
      const config = { result: { label: 'initial' } };
      return Object.assign(() => config.result.label || 'fallback', {
        config,
      });
    });
    const seed = ngMocks.get(Child);
    delete ngMocks.stub<Echo>(seed, 'echo').config.result.label;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('fallback');
    expect(child.echo()).toBe('fallback');
    expect(seed.echo()).toBe('fallback');
  });

  it('keeps a deleted option absent on the spy itself', () => {
    ngMocks.autoSpy(() => {
      const spy = Object.assign(
        (): string => spy.label || 'fallback',
        { label: 'initial' },
      );
      return spy;
    });
    const seed = ngMocks.get(Child);
    delete ngMocks.stub<{ label?: string }>(seed, 'echo').label;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('fallback');
    expect(seed.echo()).toBe('fallback');
  });

  it('keeps a deleted option absent on the direct configuration object', () => {
    type Echo = { config: { label?: string } };
    ngMocks.autoSpy(() => {
      const config = { label: 'initial' };
      return Object.assign(() => config.label || 'fallback', {
        config,
      });
    });
    const seed = ngMocks.get(Child);
    delete ngMocks.stub<Echo>(seed, 'echo').config.label;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('fallback');
    expect(seed.echo()).toBe('fallback');
  });

  it('omits the original options after replacing the configuration', () => {
    type Echo = { config: { label?: string } };
    ngMocks.autoSpy(() => {
      const spy = Object.assign(
        (): string => spy.config.label || 'fallback',
        {
          config: { label: 'initial' },
        },
      );
      return spy;
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').config = {};
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('fallback');
    expect(seed.echo()).toBe('fallback');
  });

  it('keeps the length of a custom queue shortened after injection', () => {
    type Echo = { results: string[] };
    ngMocks.autoSpy(() => {
      const results = ['initial', 'remaining'];
      return Object.assign(() => results.join(','), { results });
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').results.shift();
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('remaining');
    expect(seed.echo()).toBe('remaining');
  });

  it('isolates the custom return map edited in a late callback', () => {
    ngMocks.autoSpy(() => {
      const config = {
        returns: new Map<string, string>([['key', 'initial']]),
      };
      return Object.assign(() => config.returns.get('key'), {
        config,
      });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = { config: { returns: Map<string, string> } };
      ngMocks
        .stub<Echo>(instance, 'echo')
        .config.returns.set('key', 'local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('keeps new entries in an injected custom set after a late callback', () => {
    type Echo = { config: { enabled: Set<string> } };
    ngMocks.autoSpy(() => {
      const config = { enabled: new Set<string>() };
      return Object.assign(
        () => (config.enabled.has('key') ? 'on' : 'off'),
        { config },
      );
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').config.enabled.add('key');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.enabled.clear();
      expect(instance.echo()).toBe('off');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('on');
    expect(child.echo()).toBe('on');
    expect(seed.echo()).toBe('on');
  });

  it('keeps the identity of an object added to a custom set after injection', () => {
    const external = { id: 1 };
    ngMocks.autoSpy(() => {
      const enabled = new Set<object>();
      return Object.assign(
        () => (enabled.has(external) ? 'on' : 'off'),
        { enabled },
      );
    });
    const seed = ngMocks.get(Child);
    ngMocks
      .stub<{ enabled: Set<object> }>(seed, 'echo')
      .enabled.add(external);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('on');
    expect(child.echo()).toBe('on');
    expect(seed.echo()).toBe('on');
  });

  it('updates the return map captured directly by a custom spy', () => {
    type Echo = { returns: Map<string, string> };
    ngMocks.autoSpy(() => {
      const returns = new Map<string, string>();
      return Object.assign(() => returns.get('key'), { returns });
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').returns.set('key', 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').returns.clear();
      expect(instance.echo()).toBeUndefined();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('applies edits to the local set captured by a custom spy', () => {
    ngMocks.autoSpy(() => {
      const enabled = new Set<string>(['key']);
      return Object.assign(
        () => (enabled.has('key') ? 'on' : 'off'),
        { config: { enabled } },
      );
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = { config: { enabled: Set<string> } };
      ngMocks.stub<Echo>(instance, 'echo').config.enabled.clear();
      expect(instance.echo()).toBe('off');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('off');
    expect(seed.echo()).toBe('on');
  });

  it('keeps edits to records in a custom set local to the child', () => {
    ngMocks.autoSpy(() => {
      const config = { results: new Set([{ label: 'initial' }]) };
      return Object.assign(
        () => config.results.values().next().value!.label,
        { config },
      );
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = { config: { results: Set<{ label: string }> } };
      const { results } = ngMocks.stub<Echo>(instance, 'echo').config;
      results.values().next().value!.label = 'local';
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('leaves collection proxies in the custom factory without requiring native storage', () => {
    const cache = new Proxy(new Map(), {});
    const results = new Proxy(new Set(), {});
    ngMocks.autoSpy(() =>
      Object.assign(() => 'initial', { cache, results }),
    );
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

  it('keeps a private map key captured only by the factory callback', () => {
    ngMocks.autoSpy(() => {
      const key = {};
      const rows = new Map<object, string>();
      rows.set(key, 'initial');
      return Object.assign(() => rows.get(key), { rows });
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

  it('keeps private function and service identities in a custom set', () => {
    class Service {}
    ngMocks.autoSpy(() => {
      const callback = () => true;
      const service = new Service();
      const enabled = new Set<object>([callback, service]);
      return Object.assign(
        () =>
          enabled.has(callback) && enabled.has(service)
            ? 'on'
            : 'off',
        { enabled },
      );
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('on');
    expect(seed.echo()).toBe('on');
  });

  it('keeps private symbols captured by the factory for a map and a set', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const rows = new Map<symbol, string>();
      const enabled = new Set([key]);
      rows.set(key, 'initial');
      return Object.assign(
        () => (enabled.has(key) ? rows.get(key) : 'disabled'),
        { rows, enabled },
      );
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

  it('keeps the factory service used as a field and a map key', () => {
    class Service {}
    ngMocks.autoSpy(() => {
      const key = new Service();
      const rows = new Map<Service, string>();
      rows.set(key, 'initial');
      return Object.assign(() => rows.get(key), { key, rows });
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

  it('keeps a service shared by a nested setting, a map value and collection keys', () => {
    class Service {}
    ngMocks.autoSpy(() => {
      const key = new Service();
      const selected = new Map<string, Service>();
      selected.set('key', key);
      const rows = new Map<Service, string>();
      rows.set(key, 'initial');
      const enabled = new Set([key]);
      const config = { key, selected, rows, enabled };
      return Object.assign(
        () =>
          config.enabled.has(config.key)
            ? config.rows.get(config.selected.get('key')!)
            : 'off',
        { config },
      );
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

  it('keeps the private symbol shared between a setting and a map key', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const rows = new Map<symbol, string>();
      rows.set(key, 'initial');
      const config = { key, rows };
      return Object.assign(() => config.rows.get(config.key), {
        config,
      });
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

  it('keeps the factory symbol stored as both a map value and a key', () => {
    ngMocks.autoSpy(() => {
      const key = Symbol('key');
      const selected = new Map<string, symbol>();
      const rows = new Map<symbol, string>();
      selected.set('key', key);
      rows.set(key, 'initial');
      return Object.assign(() => rows.get(selected.get('key')!), {
        selected,
        rows,
      });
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

  it('keeps object keys shared with settings and external keys in the return map', () => {
    const external = { id: 2 };
    ngMocks.autoSpy(() => {
      const key = { id: 1 };
      const rows = new Map<typeof key, string>();
      rows.set(key, 'local');
      rows.set(external, 'external');
      const config = { rows, key };
      return Object.assign(
        () =>
          config.rows.get(config.key) +
          '/' +
          config.rows.get(external),
        { config },
      );
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('local/external');
    expect(seed.echo()).toBe('local/external');
  });

  it('keeps an edited map key shared with a field regardless of field order', () => {
    type Echo = {
      config: {
        key: object;
        rows: Map<object, string>;
        current: object;
      };
    };
    const external = { id: 2 };
    ngMocks.autoSpy(() => {
      const key = { id: 1 };
      const rows = new Map<object, string>();
      rows.set(key, 'initial');
      const config = { key, rows, current: key };
      return Object.assign(
        () =>
          config.rows.get(config.key) +
          '/' +
          config.rows.get(config.current),
        { config },
      );
    });
    const seed = ngMocks.get(Child);
    const config = ngMocks.stub<Echo>(seed, 'echo').config;
    config.key = external;
    config.current = external;
    config.rows.set(external, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited/edited');
    expect(seed.echo()).toBe('edited/edited');
  });

  it('keeps functions stored in a factory map local to the rendered child', () => {
    ngMocks.autoSpy(() => {
      const config = { label: 'initial' };
      const rows = new Map<string, (value: string) => void>();
      rows.set('set', value => {
        config.label = value;
      });
      return Object.assign(() => config.label, { config, rows });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = { rows: Map<string, (value: string) => void> };
      const rows = ngMocks.stub<Echo>(instance, 'echo').rows;
      rows.get('set')!('local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('keeps an explicit replacement for a factory function stored in a map', () => {
    type Echo = { rows: Map<string, () => string> };
    ngMocks.autoSpy(() => {
      const rows = new Map<string, () => string>();
      rows.set('read', () => 'initial');
      return Object.assign(() => rows.get('read')!(), { rows });
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').rows.set('read', () => 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('uses the functions from a replacement map supplied after injection', () => {
    type Echo = { config: { rows: Map<string, () => string> } };
    ngMocks.autoSpy(() => {
      const config = { rows: new Map<string, () => string>() };
      config.rows.set('read', () => 'initial');
      return Object.assign(() => config.rows.get('read')!(), {
        config,
      });
    });
    const seed = ngMocks.get(Child);
    const rows = new Map<string, () => string>();
    rows.set('read', () => 'replacement');
    ngMocks.stub<Echo>(seed, 'echo').config.rows = rows;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('replacement');
    expect(seed.echo()).toBe('replacement');
  });

  it('uses the existing factory fields as keys when the injected spy populates empty maps', () => {
    class Service {}
    type Echo = {
      rows: Map<object | symbol, string>;
      key: object;
      service: Service;
      token: symbol;
    };
    ngMocks.autoSpy(() => {
      const spy = Object.assign(
        (): string => {
          return (
            spy.rows.get(spy.key) +
            '/' +
            spy.rows.get(spy.service) +
            '/' +
            spy.rows.get(spy.token)
          );
        },
        {
          rows: new Map<object | symbol, string>(),
          key: { id: 1 },
          service: new Service(),
          token: Symbol('token'),
        },
      );
      return spy;
    });
    const seed = ngMocks.get(Child);
    const spy = ngMocks.stub<Echo>(seed, 'echo');
    spy.rows.set(spy.key, 'key');
    spy.rows.set(spy.service, 'service');
    spy.rows.set(spy.token, 'token');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('key/service/token');
    expect(seed.echo()).toBe('key/service/token');
  });

  it('uses the external key assigned directly to the injected spy', () => {
    type Echo = { key: object; rows: Map<object, string> };
    ngMocks.autoSpy(() => {
      const spy = Object.assign(
        (): string => spy.rows.get(spy.key)!,
        {
          key: { id: 1 },
          rows: new Map<object, string>(),
        },
      );
      return spy;
    });
    const seed = ngMocks.get(Child);
    const spy = ngMocks.stub<Echo>(seed, 'echo');
    const external = { id: 2 };
    spy.key = external;
    spy.rows.set(external, 'edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      expect(ngMocks.stub<Echo>(instance, 'echo').key).toBe(external);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(seed.echo()).toBe('edited');
  });

  it('keeps the surviving private key after deleting the first map entry', () => {
    type Echo = { rows: Map<object, string> };
    ngMocks.autoSpy(() => {
      const key = {};
      const rows = new Map<object, string>();
      rows.set({}, 'first');
      rows.set(key, 'second');
      return Object.assign(() => rows.get(key), { rows });
    });
    const seed = ngMocks.get(Child);
    const rows = ngMocks.stub<Echo>(seed, 'echo').rows;
    rows.delete(rows.keys().next().value!);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      expect(ngMocks.stub<Echo>(instance, 'echo').rows.size).toBe(1);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('second');
    expect(seed.echo()).toBe('second');
  });

  it('keeps the factory method on a record in the local return map', () => {
    ngMocks.autoSpy(() => {
      const result = {
        label: 'initial',
        set: (label: string) => {
          result.label = label;
        },
      };
      const rows = new Map<string, typeof result>();
      rows.set('key', result);
      return Object.assign(() => rows.get('key')!.label, {
        config: { rows },
      });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = {
        config: { rows: Map<string, { set(label: string): void }> };
      };
      ngMocks
        .stub<Echo>(instance, 'echo')
        .config.rows.get('key')!
        .set('local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('keeps the factory method on a record in the local return set', () => {
    ngMocks.autoSpy(() => {
      const result = {
        label: 'initial',
        set: (label: string) => {
          result.label = label;
        },
      };
      const rows = new Set([result]);
      return Object.assign(() => rows.values().next().value!.label, {
        rows,
      });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = { rows: Set<{ set(label: string): void }> };
      const rows = ngMocks.stub<Echo>(instance, 'echo').rows;
      rows.values().next().value!.set('local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('retains a service instance stored in the custom spy settings', () => {
    class Service {
      public read(): string {
        return 'provided';
      }
    }
    type Echo = { config: { service: Service } };
    ngMocks.autoSpy(() => {
      const config = { service: new Service() };
      return Object.assign(() => config.service.read(), { config });
    });
    const seed = ngMocks.get(Child);
    const { service } = ngMocks.stub<Echo>(seed, 'echo').config;
    MockInstance(Child, instance => {
      // Only the settings object belongs to the child.
      const { config } = ngMocks.stub<Echo>(instance, 'echo');
      expect(config.service).toBe(service);
      config.service = { read: () => 'local' };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('provided');
  });

  it('uses the result captured by the local spy even when the config stores it in an array', () => {
    ngMocks.autoSpy(() => {
      const result = {
        label: 'initial',
        set: (label: string) => {
          result.label = label;
        },
      };
      return Object.assign(() => result.label, {
        config: { results: [result] },
      });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = {
        config: {
          results: Array<{ label: string; set(label: string): void }>;
        };
      };
      const result = ngMocks.stub<Echo>(instance, 'echo').config
        .results[0];
      result.label = 'direct';
      expect(instance.echo()).toBe('direct');
      result.set('local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('isolates an array assigned after injection', () => {
    type Echo = { config: { results: string[] } };
    ngMocks.autoSpy(() => {
      const config = { results: ['initial'] };
      return Object.assign(() => config.results[0], { config });
    });
    const seed = ngMocks.get(Child);
    const results = ['edited'];
    ngMocks.stub<Echo>(seed, 'echo').config.results = results;
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.results[0] =
        'local';
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo).toBe(seed.echo);
    expect(results).toEqual(['edited']);
  });

  it('keeps a late edit to a custom settings class on the child', () => {
    class Settings {
      public result = 'initial';
    }
    ngMocks.autoSpy(() => {
      const config = new Settings();
      return Object.assign(() => config.result, { config });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      ngMocks.stub<{ config: Settings }>(
        instance,
        'echo',
      ).config.result = 'local';
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('keeps a method that closes over a nested factory result local', () => {
    ngMocks.autoSpy(() => {
      const result = {
        label: 'initial',
        set: (label: string) => {
          result.label = label;
        },
      };
      const config = { result };
      return Object.assign(() => config.result.label, { config });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = {
        config: { result: { set(label: string): void } };
      };
      ngMocks.stub<Echo>(instance, 'echo').config.result.set('local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('keeps a non-enumerable method bound to the local factory result', () => {
    ngMocks.autoSpy(() => {
      const result = { label: 'initial' };
      Object.defineProperty(result, 'set', {
        writable: true,
        value: (label: string) => {
          result.label = label;
        },
      });
      return Object.assign(() => result.label, {
        config: { result },
      });
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      type Echo = {
        config: { result: { set(label: string): void } };
      };
      ngMocks.stub<Echo>(instance, 'echo').config.result.set('local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('initial');
  });

  it('keeps a custom configuration method bound to its factory settings', () => {
    type Echo = {
      config: { result: string; set(value: string): void };
    };
    ngMocks.autoSpy(() => {
      const config = {
        result: 'initial',
        set: (value: string) => {
          config.result = value;
        },
      };
      return Object.assign(() => config.result, { config });
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').config.set('edited');
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.set('local');
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    expect(child.echo).toBe(seed.echo);
    expect(seed.echo()).toBe('edited');
  });
});
