import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockInstance,
  MockProvider,
  MockService,
  ngMocks,
} from 'ng-mocks';

class Api {
  public value = 'initial';

  public read(): string {
    return this.value;
  }
}

@Component({
  selector: 'child-api-14924',
  template: '',
  ['standalone' as never]: false,
})
class Child {
  public api: { read(): string; value?: string } = {
    read: () => 'real',
  };

  public read(): string {
    return 'real';
  }
}

@Component({
  selector: 'host-api-14924',
  template:
    '<child-api-14924></child-api-14924><child-api-14924></child-api-14924>',
  ['standalone' as never]: false,
})
class Parent {}

/**
 * A component can expose a nested API initialized separately on each child.
 * An explicit stub on the injected API must reach both children without sharing their local state.
 * @see https://github.com/help-me-mom/ng-mocks/issues/14924
 */
describe('issue-14924:nested stub', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  it('applies a nested method stub to each rendered child', () => {
    MockInstance(Child, () => ({ api: { read: () => 'initial' } }));
    const seed = ngMocks.get(Child);
    const read = () => 'updated';
    ngMocks.stubMember(seed.api, 'read', read);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    expect(children.length).toBe(2);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.api.read).toBe(read);
    expect(second.api.read).toBe(read);
    expect(first.api).not.toBe(second.api);
    expect(first.api).not.toBe(seed.api);
  });

  it('applies a direct method replacement without sharing the API object', () => {
    MockInstance(Child, () => ({ api: { read: () => 'initial' } }));
    const seed = ngMocks.get(Child);
    const read = () => 'updated';
    seed.api.read = read;

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.api.read).toBe(read);
    expect(second.api.read()).toBe('updated');
    expect(first.api).not.toBe(second.api);
    expect(first.api).not.toBe(seed.api);
  });

  it('replays a generated stub without reading other members', () => {
    let reads = 0;
    MockInstance(Child, () => ({
      api: {
        read: () => 'initial',
        get value() {
          reads += 1;
          return 'unused';
        },
      },
    }));
    const seed = ngMocks.get(Child);
    const read = ngMocks.stub<() => string>(seed.api, 'read');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(first.api.read).toBe(read);
    expect(reads).toBe(0);
  });

  it('keeps the local getter when only the nested setter changes', () => {
    let calls = 0;
    MockInstance(Child, () => {
      calls += 1;
      const local = String(calls);
      return {
        api: {
          read: () => 'initial',
          get value() {
            return local;
          },
        },
      };
    });
    const seed = ngMocks.get(Child);
    const writes: string[] = [];
    ngMocks.stubMember(
      seed.api,
      'value',
      value => writes.push(String(value)),
      'set',
    );

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    first.api.value = 'first';
    second.api.value = 'second';
    expect(writes).toEqual(['first', 'second']);
    expect(first.api.value).not.toBe(second.api.value);
    expect(seed.api.value).not.toBe(first.api.value);
  });

  it('replays a value stub on a generated service without sharing the service', () => {
    MockInstance(Child, () => ({
      api: MockService(Api, { value: 'initial' }),
    }));
    const seed = ngMocks.get(Child);
    ngMocks.stubMember(seed.api, 'value', '');
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.api.value).toBe('');
    expect(child.api).not.toBe(seed.api);
  });

  it('replays a value stub on a local class without sharing the instance', () => {
    MockInstance(Child, () => ({ api: new Api() }));
    const seed = ngMocks.get(Child);
    ngMocks.stubMember(seed.api, 'value', '');
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.api.read()).toBe('');
    expect(child.api).not.toBe(seed.api);
  });

  it('exposes an explicit nested value to a late callback', () => {
    MockInstance(Child, () => ({
      api: { read: () => 'initial', value: 'initial' },
    }));
    const seed = ngMocks.get(Child);
    ngMocks.stubMember(seed.api, 'value', '');
    MockInstance(Child, instance => {
      const current = instance.api.value;
      instance.api.read = () => String(current);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(first.api.read()).toBe('');
    expect(first.api.value).toBe('');
    expect(seed.api.read()).toBe('initial');
  });

  it('exposes an assigned data field to a late callback without sharing the API', () => {
    MockInstance(Child, () => ({
      api: { read: () => 'initial', value: 'initial' },
    }));
    const seed = ngMocks.get(Child);
    seed.api.value = '';
    MockInstance(Child, instance => {
      const current = instance.api.value;
      instance.api.read = () => String(current);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(first.api.read()).toBe('');
    expect(first.api.value).toBe('');
    expect(first.api).not.toBe(seed.api);
    expect(seed.api.read()).toBe('initial');
  });

  it('isolates a configured nested spy while a late callback runs', () => {
    ngMocks.autoSpy(() => {
      const config = { result: 'initial' };
      return Object.assign(() => config.result, { config });
    });
    try {
      type Read = { config: { result: string } };
      MockInstance(Child, () => ({
        api: MockService<Child['api']>({ read: () => 'real' }),
      }));
      const seed = ngMocks.get(Child);
      ngMocks.stub<Read>(seed.api, 'read').config.result = 'updated';
      MockInstance(Child, instance => {
        instance.api.value = instance.api.read();
        ngMocks.stub<Read>(instance.api, 'read').config.result =
          'local';
        expect(instance.api.read()).toBe('local');
      });

      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
      expect(first.api.value).toBe('updated');
      expect(first.api.read).toBe(seed.api.read);
      expect(seed.api.read()).toBe('updated');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('keeps a local API linked to the injected method after rendering', () => {
    MockInstance(Child, instance => ({
      api: { read: instance.read },
    }));
    const seed = ngMocks.get(Child);
    expect(seed.api.read).toBe(seed.read);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.read).toBe(seed.read);
    expect(second.read).toBe(seed.read);
    expect(first.api.read).toBe(first.read);
    expect(second.api.read).toBe(second.read);
    expect(first.api).not.toBe(seed.api);
    expect(second.api).not.toBe(first.api);
  });

  it('keeps a local API linked to a method supplied by a partial provider', () => {
    const read = MockService(Child).read;
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { read })],
    });
    MockInstance(Child, instance => ({
      api: { read: instance.read },
    }));
    const seed = ngMocks.get(Child);
    expect(seed.api.read).toBe(seed.read);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(first.read).toBe(read);
    expect(first.api.read).toBe(first.read);
    expect(first.api).not.toBe(seed.api);
  });

  it('keeps the method linked while a late callback reads the API', () => {
    MockInstance(Child, instance => ({
      api: { read: instance.read },
    }));
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      expect(instance.api.read).toBe(instance.read);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(first.api.read).toBe(seed.read);
    expect(first.api).not.toBe(seed.api);
  });

  it('links an API initialized after injection to the same method', () => {
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => ({
      api: { read: instance.read },
    }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(first.api.read).toBe(first.read);
    expect(first.read).toBe(seed.read);
    expect(first.api).not.toBe(seed.api);
  });

  it('keeps independently initialized APIs when there is no stub', () => {
    let calls = 0;
    MockInstance(Child, () => {
      calls += 1;
      const value = String(calls);
      return { api: { read: () => value } };
    });
    const seed = ngMocks.get(Child);
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(children[0], Child);
    const second = ngMocks.get(children[1], Child);
    expect(first.api.read()).not.toBe(second.api.read());
    expect(first.api.read()).not.toBe(seed.api.read());
  });
});
