import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockInstance,
  MockProvider,
  MockService,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'child-14924',
  template: '',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class Child {
  public field = '';
  public read = () => 'real';

  public get value(): string {
    throw new Error('real getter');
  }

  public set value(value: string) {
    throw new Error(`real setter: ${value}`);
  }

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
describe('issue-14924:retained spy strategies', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  afterEach(() => ngMocks.autoSpy('reset'));

  it('keeps a generated spy copied by a late callback under both names', () => {
    ngMocks.autoSpy('default');
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => ({ read: instance.echo }));
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.read).toBe(seed.echo);
    expect(seed.read).toBeUndefined();
  });

  it('keeps both names of an edited generated spy after a late callback changes its copy', () => {
    type Echo = { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: 'initial' };
      return Object.assign(() => config.result, { config });
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').config.result = 'explicit';
    MockInstance(Child, instance => {
      // The local change must not survive under the second name.
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'local';
      return { read: instance.echo };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.read).toBe(seed.echo);
    expect(child.read()).toBe('explicit');
    expect(seed.echo()).toBe('explicit');
  });

  it('keeps a late change to a local getter spy when only the injected setter changed', () => {
    type Getter = (() => string) & { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: 'initial' };
      return Object.assign(() => config.result, { config });
    });
    MockInstance(Child, instance => {
      const get = ngMocks.stub<Getter>({ read: () => '' }, 'read');
      ngMocks.stubMember(instance, 'value', get, 'get');
    });
    const seed = ngMocks.get(Child);
    const writes: string[] = [];
    const set = (value: string) => writes.push(value);
    ngMocks.stubMember(seed, 'value', set, 'set');
    MockInstance(Child, instance => {
      // Replaying the setter must leave the child's getter configurable.
      ngMocks.stub<Getter>(instance, 'value', 'get').config.result =
        'local';
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    child.value = 'written';
    expect(writes).toEqual(['written']);
    expect(ngMocks.stub(child, 'value', 'set')).toBe(set);
    expect(child.value).toBe('local');
    expect(seed.value).toBe('initial');
  });

  it('keeps a local getter after reusing a child with a generated accessor pair', () => {
    ngMocks.autoSpy('default');
    ngMocks.get(Child);
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const supplied = ngMocks.get(ngMocks.find(fixture, Child), Child);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);
    MockInstance(Child, 'value', () => 'local', 'get');

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const child = ngMocks.get(ngMocks.find(next, Child), Child);
    expect(child.value).toBe('local');
    expect(supplied.value).toBeUndefined();
  });

  it('keeps only the edited setter when a reused child gets a new callback', () => {
    ngMocks.autoSpy('default');
    const seed = ngMocks.get(Child);
    const writes: string[] = [];
    const set = (value: string) => writes.push(value);
    ngMocks.stubMember(seed, 'value', set, 'set');
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const supplied = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(ngMocks.stub(supplied, 'value', 'set')).toBe(set);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);
    // The copied getter is generated. Only the injected setter was replaced.
    MockInstance(Child, instance => {
      ngMocks.stubMember(instance, 'value', () => 'local', 'get');
      ngMocks.stubMember(
        instance,
        'value',
        () => writes.push('local'),
        'set',
      );
    });

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const child = ngMocks.get(ngMocks.find(next, Child), Child);
    child.value = 'written';
    expect(writes).toEqual(['written']);
    expect(child.value).toBe('local');
    expect(supplied.value).toBeUndefined();
  });

  it('reads a plain value provider in a late callback', () => {
    ngMocks.autoSpy('default');
    const seed = { echo: () => 'provided' };
    TestBed.configureTestingModule({
      providers: [{ provide: Child, useValue: seed }],
    });
    expect(ngMocks.get(Child).echo).toBe(seed.echo);
    // Capture the result before the child receives its final methods.
    MockInstance(Child, instance => ({ field: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('provided');
    expect(child.echo).toBe(seed.echo);
    expect('field' in seed).toBe(false);
  });

  it('reads a MockService value provider in a late callback', () => {
    ngMocks.autoSpy('default');
    const seed = MockService(Child, { echo: () => 'configured' });
    TestBed.configureTestingModule({
      providers: [{ provide: Child, useValue: seed }],
    });
    expect(ngMocks.get(Child)).toBe(seed);
    MockInstance(Child, instance => ({ field: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('configured');
    expect(child.echo).toBe(seed.echo);
    expect(seed.field).toBeUndefined();
  });

  it('updates a method copied from a plain provider after reusing the child', () => {
    ngMocks.autoSpy('default');
    const seed = { echo: () => 'provided' };
    TestBed.configureTestingModule({
      providers: [{ provide: Child, useValue: seed }],
    });
    expect(ngMocks.get(Child).echo).toBe(seed.echo);
    MockInstance(Child, instance => ({ read: instance.echo }));
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const supplied = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(supplied.read).toBe(seed.echo);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);
    MockInstance(Child);
    MockInstance(Child, 'read', () => 'fresh');

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const child = ngMocks.get(ngMocks.find(next, Child), Child);
    expect(child.read()).toBe('fresh');
    expect(child.echo).toBe(seed.echo);
  });

  it('replaces a copied method after reusing the rendered child as a provider', () => {
    ngMocks.autoSpy('default');
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => ({ read: instance.echo }));
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const supplied = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(supplied.read).toBe(seed.echo);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);
    MockInstance(Child);
    MockInstance(Child, 'read', () => 'fresh');

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const child = ngMocks.get(ngMocks.find(next, Child), Child);
    expect(child.read()).toBe('fresh');
    expect(child.echo).toBe(seed.echo);
    expect(supplied.read).toBe(seed.echo);
  });

  it('observes a registry reset that replaces the spy implementation without calling mockReset', () => {
    ngMocks.autoSpy('default');
    MockInstance(Child, () => {
      let read = () => 'initial';
      const echo = Object.assign(() => read(), {
        _isMockFunction: true,
        getMockName: () => 'echo',
        getMockImplementation: () => read,
        mockImplementation: (value: () => string) => {
          read = value;
        },
      });
      // The registry owns the mock state. A reset can replace the implementation directly.
      Object.defineProperty(echo, 'mock', {
        set: (value: () => string) => {
          read = value;
        },
      });
      return { echo };
    });
    const seed = ngMocks.get(Child);
    Object.assign(seed.echo, { mock: () => 'reset' });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.echo()).toBe('reset');
  });

  it('keeps the supplied spy API after automatic spies are disabled', () => {
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    ngMocks.autoSpy('default');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => ({ read: instance.echo }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.read).toBe(echo);
    expect(child.echo).toBe(echo);
    expect(seed.echo).toBe(echo);
  });

  it('keeps a supplied spy API when the runner has no global factory', () => {
    ngMocks.autoSpy('default');
    let read = () => 'provided';
    const echo = Object.assign(() => read(), {
      _isMockFunction: true,
      getMockImplementation: () => read,
      mockName: () => undefined,
      mockImplementation: (value: () => string) => {
        read = value;
      },
    });
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    ngMocks.get(Child);
    MockInstance(Child, instance => {
      ngMocks
        .stub<typeof echo>(instance, 'echo')
        .mockImplementation(() => 'configured');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('configured');
  });

  it('replays a public implementation change on a frozen spy', () => {
    ngMocks.autoSpy('default');
    type Echo = (() => string) & {
      mockImplementation(read: () => string): void;
    };
    MockInstance(Child, () => {
      let read = () => 'initial';
      const echo = Object.assign(() => read(), {
        _isMockFunction: true,
        getMockImplementation: () => read,
        mockImplementation: (value: () => string) => {
          read = value;
        },
      });
      // The methods stay immutable while their implementation can still change.
      Object.freeze(echo);
      return { echo };
    });
    const seed = ngMocks.get(Child);
    ngMocks
      .stub<Echo>(seed, 'echo')
      .mockImplementation(() => 'explicit');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.echo()).toBe('explicit');
  });

  it('applies the provider fallback before a late callback reads the spy', () => {
    type Echo = (() => string) & {
      mockImplementation(read: () => string): void;
    };
    ngMocks.autoSpy(() => {
      let read = () => 'default';
      return Object.assign(() => read(), {
        _isMockFunction: true,
        getMockImplementation: () => read,
        mockImplementation: (value: () => string) => {
          read = value;
        },
      });
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    echo.mockImplementation(() => 'provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => ({ field: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('provided');
    expect(child.echo).toBe(echo);
    expect(seed.field).toBeUndefined();
  });

  it('uses the new provider return value when a late callback reads the spy', () => {
    type Echo = (() => string) & {
      mockImplementation(read: () => string): void;
    };
    ngMocks.autoSpy(() => {
      let read = () => 'default';
      return Object.assign(() => read(), {
        _isMockFunction: true,
        getMockImplementation: () => read,
        mockImplementation: (value: () => string) => {
          read = value;
        },
      });
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    echo.mockImplementation(() => 'provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    echo.mockImplementation(() => 'explicit');
    MockInstance(Child, instance => ({ field: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('explicit');
    expect(child.echo).toBe(echo);
    expect(seed.field).toBeUndefined();
  });

  it('restores custom provider settings on a child after clearing the callback', () => {
    ngMocks.autoSpy(() => {
      const config = { result: 'provided' };
      return Object.assign(() => config.result, { config });
    });
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      type Echo = { config: { result: string } };
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'initial';
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('provided');
    expect(seed.echo()).toBe('initial');
  });

  it('keeps an empty MockService method when a late callback runs with a new spy factory', () => {
    ngMocks.autoSpy('default');
    const echo = MockService(Child).echo;
    ngMocks.autoSpy('reset');
    ngMocks.autoSpy(() => () => 'custom');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    // The new factory must not change the method supplied to the provider.
    MockInstance(Child, instance => ({
      field: instance.echo() || 'empty',
    }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('empty');
    expect(child.echo).toBe(echo);
    expect(seed.echo()).toBeUndefined();
  });

  it('does not repeat a factory that restored the previous spy factory', () => {
    let calls = 0;
    ngMocks.autoSpy(() => () => 'base');
    ngMocks.autoSpy(() => {
      calls += 1;
      if (calls === 1) {
        ngMocks.autoSpy('reset');
      }
      return () => 'once';
    });
    const echo = MockService(Child).echo;
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    expect(ngMocks.get(Child).echo).toBe(echo);
    MockInstance(Child, instance => ({ field: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('once');
    expect(calls).toBe(1);
    expect(MockService(Child).echo()).toBe('base');
  });

  it('keeps the MockService spy label when a late callback reads the provider', () => {
    ngMocks.autoSpy(name => () => name);
    const echo = MockService(Child, 'supplied').echo;
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, 'field', 'initial');
    const seed = ngMocks.get(Child);
    expect(seed.echo()).toBe('supplied.echo');
    // Both names must share the same local copy of the unchanged spy.
    seed.read = seed.echo;
    MockInstance(Child, instance => {
      expect(instance.read).toBe(instance.echo);
      return { field: instance.read() };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('supplied.echo');
    expect(child.echo).toBe(echo);
    expect(child.read).toBe(echo);
    expect(seed.field).toBe('initial');
  });

  it('lets a callback read a function configured directly on a custom provider spy', () => {
    type Echo = Child['echo'] & { read: () => string };
    ngMocks.autoSpy(() => {
      const spy = Object.assign((): string => spy.read(), {
        read: () => 'initial',
      });
      return spy;
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    echo.read = () => 'provided';
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    // The callback reads the provider setting before the child gets the original spy back.
    MockInstance(Child, instance => ({ field: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('provided');
    expect(child.echo).toBe(echo);
    expect(seed.echo()).toBe('provided');
  });

  it('lets a callback read and replace a function in a custom provider setting', () => {
    type Echo = Child['echo'] & { config: { read: () => string } };
    ngMocks.autoSpy(() => {
      const config = { read: () => 'initial' };
      return Object.assign(() => config.read(), { config });
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    echo.config.read = () => 'provided';
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.read = () =>
        'local';
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('provided');
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('provided');
  });

  it('lets a late callback read and replace an optional provider setting', () => {
    type Echo = Child['echo'] & { config: { read?: () => string } };
    ngMocks.autoSpy(() => {
      const config: { read?: () => string } = {};
      return Object.assign(() => config.read && config.read(), {
        config,
      });
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    // The factory leaves this setting absent on each new spy.
    echo.config.read = () => 'provided';
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.read = () =>
        'local';
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('provided');
    expect(child.echo()).toBe('local');
    expect(seed.echo()).toBe('provided');
  });

  it('lets a late callback read and change a custom provider spy locally', () => {
    type Echo = { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = {
        result: 'initial',
        get unused(): string {
          throw new Error('unexpected read');
        },
      };
      return Object.assign(() => config.result, {
        config,
        label: 'custom',
      });
    });
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').config.result = 'configured';
    MockInstance(Child, instance => {
      // Start with the injected setting. Only the child can see the local change.
      instance.field = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'local';
      expect(instance.echo()).toBe('local');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('configured');
    expect(seed.echo()).toBe('configured');
  });

  it('preserves a provider spy configured after injection', () => {
    type Echo = { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: '' };
      return Object.assign(() => config.result, { config });
    });
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'initial';
    });
    const seed = ngMocks.get(Child);
    expect(seed.echo()).toBe('initial');
    ngMocks.stub<Echo>(seed, 'echo').config.result = 'configured';

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(echo);
    expect(child.echo()).toBe('configured');
    expect(seed.echo()).toBe('configured');
  });

  it('reads a provider spy edit between an existing and a late callback', () => {
    type Echo = { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: 'provided' };
      return Object.assign(() => config.result, { config });
    });
    const echo = MockService(Child).echo;
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'initial';
    });
    const seed = ngMocks.get(Child);
    expect(seed.echo()).toBe('initial');
    ngMocks.stub<Echo>(seed, 'echo').config.result = 'configured';
    // The first callback runs on the child before the injected edit takes effect.
    MockInstance(Child, instance => {
      instance.field = instance.echo();
      instance.read = instance.echo;
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'local';
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('configured');
    expect(child.echo).toBe(echo);
    expect(child.read).toBe(echo);
    expect(seed.echo()).toBe('configured');
  });

  it('isolates edits to a spy outside the provider partial during a callback', () => {
    type Echo = (() => string) & { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: 'provided' };
      return Object.assign(() => config.result, { config });
    });
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { field: 'unrelated' })],
    });
    MockInstance(Child, instance => {
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'initial';
    });
    const seed = ngMocks.get(Child);
    expect(seed.echo()).toBe('initial');
    ngMocks.stub<Echo>(seed, 'echo').config.result = 'explicit';

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.echo()).toBe('explicit');
    expect(seed.echo()).toBe('explicit');
  });

  it('lets a late callback read and customize a spy outside the provider partial', () => {
    type Echo = (() => string) & { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: 'provided' };
      return Object.assign(() => config.result, { config });
    });
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { field: 'unrelated' })],
    });
    const seed = ngMocks.get(Child);
    ngMocks.stub<Echo>(seed, 'echo').config.result = 'explicit';
    MockInstance(Child, instance => {
      const value = instance.echo();
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'local';
      return { read: () => value };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.read()).toBe('explicit');
    expect(child.echo).toBe(seed.echo);
    expect(child.echo()).toBe('explicit');
    expect(seed.echo()).toBe('explicit');
  });

  it('reads an edited getter on a generated class provider after the field initializer', () => {
    ngMocks.autoSpy('default');
    MockInstance(Child, instance => {
      instance.field = 'initial';
    });
    const seed = ngMocks.get(Child);
    expect(seed.field).toBe('initial');
    // The existing callback must run before the getter replaces the writable field.
    ngMocks.stubMember(seed, 'field', () => 'edited', 'get');
    MockInstance(Child, instance => {
      const value = instance.field;
      return { read: () => value };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.read()).toBe('edited');
    expect(child.field).toBe('edited');
    expect(seed.read).toBeUndefined();
  });

  it('initializes a field before replaying an injected getter without a setter', () => {
    ngMocks.autoSpy('default');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo: () => 'provided' })],
    });
    MockInstance(Child, instance => {
      instance.field = 'initial';
    });
    const seed = ngMocks.get(Child);
    expect(seed.field).toBe('initial');
    const get = () => 'explicit';
    ngMocks.stubMember(seed, 'field', get, 'get');

    // The initializer must still write to a plain field on the child.
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(ngMocks.stub(child, 'field', 'get')).toBe(get);
    expect(child.field).toBe('explicit');
    expect(seed.field).toBe('explicit');
  });

  it('keeps an earlier field initializer when a late callback reads an edited method', () => {
    ngMocks.autoSpy('default');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo: () => 'provided' })],
    });
    MockInstance(Child, instance => {
      instance.field = 'initial';
    });
    const seed = ngMocks.get(Child);
    ngMocks.stubMember(seed, 'field', () => 'explicit', 'get');
    ngMocks.stub(seed, { echo: () => 'edited' });
    // Adding a callback keeps the earlier field assignment active.
    MockInstance(Child, instance => {
      const value = instance.echo();
      return { read: () => value };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('explicit');
    expect(child.read()).toBe('edited');
    expect(seed.read).toBeUndefined();
  });

  it('preserves a replacement spy when the child callback configures the provider method', () => {
    type Echo = (() => string) & { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: 'provided' };
      return Object.assign(() => config.result, { config });
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      ngMocks.stub<Echo>(instance, 'echo').config.result = 'initial';
    });
    const seed = ngMocks.get(Child);
    // Replace the spy itself after injection. The child must leave its settings intact.
    const replacement = ngMocks.stub<Echo>(
      { echo: () => '' },
      'echo',
    );
    replacement.config.result = 'explicit';
    ngMocks.stub(seed, { echo: replacement });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(replacement);
    expect(child.echo()).toBe('explicit');
    expect(seed.echo()).toBe('explicit');
    expect(echo()).toBe('initial');
  });

  it('keeps an initialized method local under both names in a late callback', () => {
    ngMocks.autoSpy('default');
    MockInstance(Child, () => ({
      echo: ngMocks.stub<() => string>({ echo: () => '' }, 'echo'),
    }));
    const seed = ngMocks.get(Child);
    seed.read = seed.echo;
    MockInstance(Child, instance => {
      expect(instance.echo).not.toBe(seed.echo);
      expect(instance.read).toBe(instance.echo);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).not.toBe(seed.echo);
    expect(child.read).toBe(seed.echo);
  });

  it('leaves a nonconfigurable provider member on its original instance', () => {
    ngMocks.autoSpy('default');
    const seed = ngMocks.get(Child);
    // Older Zone.js changes configurable on mutable descriptors.
    const descriptor = { value: 'locked', configurable: false };
    Object.freeze(descriptor);
    Object.defineProperty(seed, 'field', descriptor);
    expect(
      Object.getOwnPropertyDescriptor(seed, 'field')!.configurable,
    ).toBe(false);
    MockInstance(Child, instance => {
      expect(instance.field).toBeUndefined();
      return { field: 'local' };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('local');
    expect(seed.field).toBe('locked');
  });

  it('keeps an initialized getter local under both names in a late callback', () => {
    ngMocks.autoSpy('default');
    MockInstance(Child, instance => {
      const get = ngMocks.stub<() => string>(
        { echo: () => '' },
        'echo',
      );
      ngMocks.stubMember(instance, 'value', get, 'get');
    });
    const seed = ngMocks.get(Child);
    seed.read = ngMocks.stub<() => string>(seed, 'value', 'get');
    MockInstance(Child, instance => {
      expect(instance.read).toBe(
        ngMocks.stub(instance, 'value', 'get'),
      );
      expect(instance.read).not.toBe(seed.read);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(ngMocks.stub(child, 'value', 'get')).not.toBe(seed.read);
    expect(child.read).toBe(seed.read);
  });

  it('resolves an alias to the initialized value of a generated accessor', () => {
    ngMocks.autoSpy('default');
    MockInstance(Child, instance => {
      ngMocks.stub(instance, 'read', 'get');
      ngMocks.stub(instance, 'read', 'set');
      instance.read = ngMocks.stub<() => string>(
        { echo: () => '' },
        'echo',
      );
    });
    const seed = ngMocks.get(Child);
    seed.echo = seed.read;
    MockInstance(Child, instance => {
      expect(instance.echo).toBe(instance.read);
      expect(instance.read).not.toBe(seed.read);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.read).not.toBe(seed.read);
  });

  it('keeps a generated method copied by a callback registered before injection', () => {
    ngMocks.autoSpy('default');
    MockInstance(Child, instance => ({ read: instance.echo }));
    const seed = ngMocks.get(Child);
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.read).toBe(seed.echo);
    expect(seed.read).toBe(seed.echo);
  });

  it('keeps a generated method copied by an earlier callback when a late callback edits a field', () => {
    ngMocks.autoSpy('default');
    MockInstance(Child, instance => ({ read: instance.echo }));
    const seed = ngMocks.get(Child);
    MockInstance(Child, 'field', 'late');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('late');
    expect(child.echo).toBe(seed.echo);
    expect(child.read).toBe(seed.echo);
  });

  it('keeps an earlier method assigned only to the rendered child', () => {
    ngMocks.autoSpy('default');
    let rendering = false;
    MockInstance(Child, instance => {
      if (rendering) {
        instance.echo = () => instance.field;
      }
    });
    const seed = ngMocks.get(Child);
    rendering = true;
    MockInstance(Child, 'field', 'late');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('late');
    expect(seed.echo()).toBeUndefined();
  });

  it('reads the injected spy after the factory changes without an alias', () => {
    ngMocks.autoSpy(() => () => 'injected');
    const seed = ngMocks.get(Child);
    ngMocks.autoSpy(() => () => 'next');
    try {
      MockInstance(Child, instance => ({ field: instance.echo() }));
      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
      expect(child.field).toBe('injected');
      expect(child.echo).toBe(seed.echo);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('reads the injected spy through an alias after the factory changes', () => {
    ngMocks.autoSpy(() => () => 'injected');
    const seed = ngMocks.get(Child);
    seed.read = seed.echo;
    ngMocks.autoSpy(() => () => 'next');
    try {
      MockInstance(Child, instance => ({ field: instance.read() }));
      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
      expect(child.field).toBe('injected');
      expect(child.read).toBe(seed.echo);
      expect(child.echo).toBe(seed.echo);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('keeps a copied generated spy under both names during a late callback', () => {
    ngMocks.autoSpy('default');
    const seed = ngMocks.get(Child);
    // Only the second name changes on the injected mock.
    seed.read = seed.echo;
    MockInstance(Child, instance => ({
      field: instance.read === instance.echo ? 'shared' : 'different',
    }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('shared');
    expect(child.read).toBe(seed.echo);
    expect(child.echo).toBe(seed.echo);
  });

  it('keeps a late change to each generated method when only its alias was edited', () => {
    ngMocks.autoSpy(() => {
      const config = { read: () => 'initial' };
      return Object.assign(() => config.read(), { config });
    });
    TestBed.overrideTemplate(
      Parent,
      '<child-14924></child-14924><child-14924></child-14924>',
    );
    const seed = ngMocks.get(Child);
    // Only read is an explicit replacement. Each child can still configure echo.
    seed.read = seed.echo;
    MockInstance(Child, instance => {
      type Echo = Child['echo'] & { config: { read: () => string } };
      expect(instance.read).toBe(instance.echo);
      ngMocks.stub<Echo>(instance, 'echo').config.read = () =>
        instance.field;
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    first.field = 'A';
    second.field = 'B';
    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
    expect(first.echo).not.toBe(second.echo);
    expect(first.read).toBe(seed.echo);
    expect(second.read).toBe(seed.echo);
    expect(seed.echo()).toBe('initial');
  });

  it('keeps a copied provider spy under both names during a late callback', () => {
    ngMocks.autoSpy('default');
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    seed.read = seed.echo;
    MockInstance(Child, instance => ({
      field: instance.read === instance.echo ? 'shared' : 'different',
    }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('shared');
    expect(child.read).toBe(echo);
    expect(child.echo).toBe(echo);
  });

  it('keeps the original spy when a later callback copies it into a field', () => {
    ngMocks.autoSpy(() => () => 'provided');
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => ({ read: instance.echo }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.read).toBe(echo);
    expect(child.echo).toBe(echo);
    expect(seed.echo).toBe(echo);
  });

  it('drops a cleared getter when only the setter was edited', () => {
    ngMocks.autoSpy('default');
    MockInstance(Child, 'field', () => 'old', 'get');
    const seed = ngMocks.get(Child);
    const writes: string[] = [];
    ngMocks.stubMember(
      seed,
      'field',
      (value: string) => writes.push(value),
      'set',
    );
    MockInstance(Child);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    child.field = 'new';
    expect(writes).toEqual(['new']);
    expect(child.field).toBeUndefined();
    expect(seed.field).toBe('old');
  });

  it('drops a cleared setter when only the getter was edited', () => {
    ngMocks.autoSpy('default');
    const writes: string[] = [];
    MockInstance(
      Child,
      'field',
      (value: string) => writes.push(value),
      'set',
    );
    const seed = ngMocks.get(Child);
    ngMocks.stubMember(seed, 'field', () => 'edited', 'get');
    MockInstance(Child);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('edited');
    const descriptor = Object.getOwnPropertyDescriptor(
      child,
      'field',
    );
    expect(descriptor && descriptor.set).toBeUndefined();
    expect(writes).toEqual([]);
  });

  it('replaces a generated setter when a reused child has an added getter', () => {
    ngMocks.autoSpy('default');
    const seed = ngMocks.get(Child);
    ngMocks.stubMember(seed, 'field', () => 'provided', 'get');
    MockInstance(Child, instance => {
      ngMocks.stub(instance, 'field', 'set');
    });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const supplied = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(supplied.field).toBe('provided');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);
    MockInstance(Child);
    const writes: string[] = [];
    MockInstance(
      Child,
      'field',
      (value: string) => writes.push(value),
      'set',
    );

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const child = ngMocks.get(ngMocks.find(next, Child), Child);
    child.field = 'new';
    expect(writes).toEqual(['new']);
    expect(child.field).toBe('provided');
  });

  it('clears a setter on reuse while preserving an added getter', () => {
    ngMocks.autoSpy('default');
    const seed = ngMocks.get(Child);
    ngMocks.stubMember(seed, 'field', () => 'provided', 'get');
    const writes: string[] = [];
    MockInstance(
      Child,
      'field',
      (value: string) => writes.push(value),
      'set',
    );
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const supplied = ngMocks.get(ngMocks.find(fixture, Child), Child);
    supplied.field = 'initial';
    expect(writes).toEqual(['initial']);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);
    MockInstance(Child);

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const child = ngMocks.get(ngMocks.find(next, Child), Child);
    expect(child.field).toBe('provided');
    const descriptor = Object.getOwnPropertyDescriptor(
      child,
      'field',
    );
    expect(descriptor && descriptor.set).toBeUndefined();
  });

  it('keeps a local getter when a setter replaces a provider value', () => {
    ngMocks.autoSpy('default');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { field: 'provided' })],
    });
    const seed = ngMocks.get(Child);
    expect(seed.field).toBe('provided');
    const writes: string[] = [];
    const set = (value: string) => writes.push(value);
    ngMocks.stubMember(seed, 'field', set, 'set');
    MockInstance(Child, instance => {
      ngMocks.stubMember(instance, 'field', () => 'local', 'get');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    child.field = 'updated';
    expect(writes).toEqual(['updated']);
    expect(ngMocks.stub(child, 'field', 'set')).toBe(set);
    expect(child.field).toBe('local');
    expect(seed.field).toBeUndefined();

    // The setter was explicit. A later render supplies its own getter.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: child }],
    });
    expect(ngMocks.get(Child)).toBe(child);
    MockInstance(Child);
    MockInstance(Child, 'field', () => 'fresh', 'get');

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const reused = ngMocks.get(ngMocks.find(next, Child), Child);
    expect(reused.field).toBe('fresh');
    expect(ngMocks.stub(reused, 'field', 'set')).toBe(set);
    expect(child.field).toBe('local');
  });

  it('keeps a provider setter spy when MockInstance sets a local getter', () => {
    const writes: string[] = [];
    ngMocks.autoSpy(() => (value: string) => writes.push(value));
    const set = ngMocks.stub<(value: string) => void>(
      { write: () => undefined },
      'write',
    );
    const partial = { value: '' };
    ngMocks.stubMember(partial, 'value', set, 'set');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    MockInstance(Child, instance => {
      ngMocks.stubMember(
        instance,
        'value',
        () => instance.field,
        'get',
      );
    });
    const seed = ngMocks.get(Child);
    expect(ngMocks.stub(seed, 'value', 'set')).toBe(set);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    child.field = 'local';
    child.value = 'written';

    expect(child.value).toBe('local');
    expect(seed.value).toBeUndefined();
    expect(ngMocks.stub(child, 'value', 'set')).toBe(set);
    expect(writes).toEqual(['written']);
  });

  it('keeps the provider getter after clearing a callback and replacing the injected setter', () => {
    ngMocks.autoSpy('default');
    const partial = {
      get value() {
        return 'provided';
      },
    };
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    MockInstance(Child, 'value', () => 'initial', 'get');
    const seed = ngMocks.get(Child);
    MockInstance(Child);
    // Only the setter changed after injection. The cleared getter belongs to the seed.
    const writes: string[] = [];
    const set = (value: string) => writes.push(value);
    ngMocks.stubMember(seed, 'value', set, 'set');
    MockInstance(Child, instance => ({ field: instance.value }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    child.value = 'written';
    expect(child.field).toBe('provided');
    expect(child.value).toBe('provided');
    expect(seed.value).toBe('initial');
    expect(ngMocks.stub(child, 'value', 'set')).toBe(set);
    expect(writes).toEqual(['written']);
  });

  it('keeps the provider setter when the injected getter spy changes', () => {
    type Getter = (() => string) & { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: 'initial' };
      return Object.assign(() => config.result, { config });
    });
    const writes: string[] = [];
    const get = ngMocks.stub<Getter>({ read: () => '' }, 'read');
    const set = (value: string) => writes.push(value);
    const partial = { value: '' };
    ngMocks.stubMember(partial, 'value', get, 'get');
    ngMocks.stubMember(partial, 'value', set, 'set');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    // Customizing another method must leave both provider accessors intact.
    MockInstance(Child, 'echo', () => 'local');
    const seed = ngMocks.get(Child);
    expect(seed.value).toBe('initial');
    get.config.result = 'configured';

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    child.value = 'written';

    expect(child.value).toBe('configured');
    expect(ngMocks.stub(child, 'value', 'get')).toBe(get);
    expect(ngMocks.stub(child, 'value', 'set')).toBe(set);
    expect(writes).toEqual(['written']);
  });

  it('keeps the provider getter when the injected setter spy changes', () => {
    type Setter = ((value: string) => void) & {
      config: { prefix: string };
    };
    const writes: string[] = [];
    ngMocks.autoSpy(() => {
      const config = { prefix: '' };
      return Object.assign(
        (value: string) => writes.push(config.prefix + value),
        { config },
      );
    });
    const get = () => 'provided';
    const set = ngMocks.stub<Setter>(
      { write: () => undefined },
      'write',
    );
    const partial = { value: '' };
    ngMocks.stubMember(partial, 'value', get, 'get');
    ngMocks.stubMember(partial, 'value', set, 'set');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    MockInstance(Child, 'echo', () => 'local');
    const seed = ngMocks.get(Child);
    expect(seed.value).toBe('provided');
    set.config.prefix = 'configured ';

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    child.value = 'written';

    expect(child.value).toBe('provided');
    expect(ngMocks.stub(child, 'value', 'get')).toBe(get);
    expect(ngMocks.stub(child, 'value', 'set')).toBe(set);
    expect(writes).toEqual(['configured written']);
  });

  it('keeps both provider spies for a field with no prototype accessors', () => {
    ngMocks.autoSpy('default');
    const partial = { field: '' };
    const get = ngMocks.stub(partial, 'field', 'get');
    const set = ngMocks.stub(partial, 'field', 'set');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    MockInstance(Child, 'echo', () => 'local');
    const seed = ngMocks.get(Child);
    seed.field = 'configured';

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('configured');
    expect(ngMocks.stub(partial, 'field', 'get')).toBe(get);
    expect(ngMocks.stub(partial, 'field', 'set')).toBe(set);
    child.field = 'child';
    expect(seed.field).toBe('configured');
  });

  it('keeps the other name of a provider spy when only one method is replaced', () => {
    ngMocks.autoSpy('default');
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo, read: echo })],
    });
    const seed = ngMocks.get(Child);
    const updated = () => 'updated';
    ngMocks.stub(seed, { echo: updated });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(seed.read).toBe(echo);
    expect(child.echo).toBe(updated);
    expect(child.read).toBe(echo);
    expect(child.read()).toBeUndefined();
  });

  it('customizes the remaining provider spy after replacing its alias', () => {
    type Echo = (() => string) & { config: { result: string } };
    ngMocks.autoSpy(() => {
      const config = { result: 'provided' };
      return Object.assign(() => config.result, { config });
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo, read: echo })],
    });
    const seed = ngMocks.get(Child);
    const updated = () => 'updated';
    seed.echo = updated;
    MockInstance(Child, instance => {
      ngMocks.stub<Echo>(instance, 'read').config.result = 'local';
    });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(updated);
    expect(child.read()).toBe('local');
    expect(seed.read).toBe(echo);
    expect(seed.read()).toBe('provided');
  });

  it('preserves both names of a provider spy inside a late callback', () => {
    ngMocks.autoSpy('default');
    const echo = ngMocks.stub<() => string>(
      { echo: () => '' },
      'echo',
    );
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo, read: echo })],
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => ({
      field: instance.echo === instance.read ? 'shared' : 'different',
    }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('shared');
    expect(child.read).toBe(seed.echo);
    expect(child.echo).toBe(seed.echo);
  });

  it('lets a late callback copy the spy stored in a generated accessor', () => {
    ngMocks.autoSpy('default');
    const read = ngMocks.stub<() => string>(
      { read: () => '' },
      'read',
    );
    const partial = { read: () => '' };
    ngMocks.stub(partial, 'read', 'get');
    ngMocks.stub(partial, 'read', 'set');
    partial.read = read;
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    const seed = ngMocks.get(Child);
    expect(seed.read).toBe(read);
    // The getter stores the spy. The callback copies its current value.
    MockInstance(Child, instance => ({ echo: instance.read }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(read);
    expect(child.read).toBe(read);
    child.read = () => 'local';
    expect(child.read()).toBe('local');
    expect(seed.read).toBe(read);
    expect(partial.read).toBe(read);
  });

  it('lets a late callback read and update a generated provider accessor', () => {
    ngMocks.autoSpy('default');
    const partial = { field: '' };
    ngMocks.stub(partial, 'field', 'get');
    ngMocks.stub(partial, 'field', 'set');
    partial.field = 'provided';
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => {
      const previous = instance.field;
      instance.field = 'local';
      return { echo: () => previous };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('provided');
    expect(child.field).toBe('local');
    expect(seed.field).toBe('provided');
    expect(partial.field).toBe('provided');
  });

  it('accepts a custom withArgs result without a Jasmine strategy', () => {
    ngMocks.autoSpy(() => {
      let result = 'default';
      return Object.assign(() => result, {
        withArgs: () => ({
          returns: (value: string) => {
            result = value;
          },
        }),
      });
    });
    MockInstance(Child, instance => {
      type Match = { returns(value: string): void };
      const echo = ngMocks.stub<{ withArgs(): Match }>(
        instance,
        'echo',
      );
      echo.withArgs().returns('configured');
    });
    const seed = ngMocks.get(Child);
    expect(seed.echo()).toBe('configured');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).not.toBe(seed.echo);
    expect(child.echo()).toBe('configured');
  });

  it('tracks a change to an argument strategy without reading its getters', () => {
    type Strategy = { result: string };
    const matches: Strategy[] = [];
    ngMocks.autoSpy(() => {
      const strategy = {
        result: 'initial',
        get unused(): string {
          throw new Error('unexpected read');
        },
      };
      return Object.assign(() => strategy.result, {
        withArgs: () => ({ and: strategy }),
      });
    });
    MockInstance(Child, instance => {
      const echo = ngMocks.stub<{ withArgs(): { and: Strategy } }>(
        instance,
        'echo',
      );
      matches.push(echo.withArgs().and);
      expect(
        echo.withArgs().and === matches[matches.length - 1],
      ).toBe(true);
    });
    const seed = ngMocks.get(Child);
    matches[0].result = 'configured';

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.echo()).toBe('configured');
  });

  it('discards the previous argument strategy after resetting a provider spy', () => {
    type Echo = Child['echo'] & {
      whenCalledWith(): object;
      mockReset(): void;
    };
    ngMocks.autoSpy(() => {
      let saved = false;
      return Object.assign(() => (saved ? 'saved' : 'clear'), {
        _isMockFunction: true,
        whenCalledWith: () => {
          saved = true;
          return {
            _isMockFunction: true,
            getMockImplementation: () => () => 'saved',
          };
        },
        mockReset: () => {
          saved = false;
        },
      });
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    echo.whenCalledWith();
    expect(echo()).toBe('saved');
    echo.mockReset();
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = ngMocks.get(Child);
    MockInstance(Child, instance => ({ field: instance.echo() }));
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.field).toBe('clear');
    expect(child.echo).toBe(seed.echo);
  });

  it('keeps a configured provider match when a callback customizes the default', () => {
    type Echo = Child['echo'] & {
      whenCalledWith(): {
        mockImplementation(value: () => string): void;
      };
      mockImplementation(value: () => string): void;
    };
    ngMocks.autoSpy(() => {
      let read = () => 'default';
      let match: (() => string) | undefined;
      return Object.assign(() => (match ? match() : read()), {
        _isMockFunction: true,
        getMockImplementation: () => read,
        mockImplementation: (value: () => string) => {
          read = value;
        },
        whenCalledWith: () => ({
          _isMockFunction: true,
          getMockImplementation: () => match,
          mockImplementation: (value: () => string) => {
            match = value;
          },
        }),
      });
    });
    const echo = ngMocks.stub<Echo>({ echo: () => '' }, 'echo');
    echo.whenCalledWith().mockImplementation(() => 'provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      ngMocks
        .stub<Echo>(instance, 'echo')
        .mockImplementation(() => 'local');
    });
    const seed = ngMocks.get(Child);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo()).toBe('provided');
    expect(child.echo).not.toBe(seed.echo);
  });

  it('keeps an unchanged argument match local when selected twice', () => {
    ngMocks.autoSpy(() => {
      let read = () => 'default';
      const match = {
        mockImplementation: (value: () => string) => {
          read = value;
        },
      };
      return Object.assign(() => read(), {
        _isMockFunction: true,
        whenCalledWith: () => match,
      });
    });
    MockInstance(Child, instance => {
      type Match = { mockImplementation(value: () => string): void };
      const echo = ngMocks.stub<{ whenCalledWith(): Match }>(
        instance,
        'echo',
      );
      const match = echo.whenCalledWith();
      match.mockImplementation(() => instance.field);
      expect(echo.whenCalledWith()).toBe(match);
    });
    const seed = ngMocks.get(Child);
    seed.field = 'injected';

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    child.field = 'rendered';
    expect(child.echo()).toBe('rendered');
    expect(seed.echo()).toBe('injected');
  });

  it('tracks a queued return on a previously selected argument match', () => {
    type Match = {
      mockImplementationOnce(value: () => string): void;
    };
    const matches: Match[] = [];
    ngMocks.autoSpy(() => {
      const queue: Array<() => string> = [];
      const match = {
        mockImplementationOnce: (value: () => string) => {
          queue.push(value);
        },
      };
      return Object.assign(
        () => (queue.shift() || (() => 'default'))(),
        {
          _isMockFunction: true,
          whenCalledWith: () => match,
        },
      );
    });
    MockInstance(Child, instance => {
      const echo = ngMocks.stub<{ whenCalledWith(): Match }>(
        instance,
        'echo',
      );
      matches.push(echo.whenCalledWith());
    });
    const seed = ngMocks.get(Child);
    matches[0].mockImplementationOnce(() => 'configured');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.echo()).toBe('configured');
    expect(child.echo()).toBe('default');
  });
});
