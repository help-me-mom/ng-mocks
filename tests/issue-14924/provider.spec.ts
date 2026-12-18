import { Component, InjectionToken, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockComponent,
  MockInstance,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'target-14924-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class Child {
  @Input() public plain = '';

  public echo() {
    return 'real';
  }

  public read() {
    return this.plain;
  }
}

@Component({
  selector: 'target-14924-parent',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <target-14924-child plain="A"></target-14924-child>
    <target-14924-child plain="B"></target-14924-child>
  `,
})
class Parent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:provider', () => {
  const echo = () => 'configured';

  MockInstance.scope();

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [MockProvider(Child, { echo })],
    });
  });

  it('replays the injected provider method on both children', () => {
    expect(ngMocks.get(Child).echo).toBe(echo);
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
  });

  it('keeps edits through an alias before the first direct injection', () => {
    const alias = new InjectionToken<Child>('alias');
    TestBed.configureTestingModule({
      providers: [{ provide: alias, useExisting: Child }],
    });
    const supplied = ngMocks.get(alias);
    const replacement = () => 'updated';
    ngMocks.stub(supplied, { echo: replacement });
    expect(ngMocks.get(Child)).toBe(supplied);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    expect(ngMocks.get(nodes[0], Child).echo).toBe(replacement);
    expect(ngMocks.get(nodes[1], Child).echo).toBe(replacement);
  });

  it('keeps edits through an alias to a generated class with a callback', () => {
    const alias = new InjectionToken<Child>('alias');
    TestBed.configureTestingModule({
      providers: [
        { provide: Child, useClass: MockComponent(Child) },
        { provide: alias, useExisting: Child },
      ],
    });
    MockInstance(Child, instance => ({
      read: () => instance.plain,
    }));
    const supplied = ngMocks.get(alias);
    const replacement = () => 'updated';
    ngMocks.stub(supplied, { echo: replacement });
    expect(ngMocks.get(Child)).toBe(supplied);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo).toBe(replacement);
    expect(second.echo).toBe(replacement);
    expect(first.read()).toBe('A');
    expect(second.read()).toBe('B');
  });

  it('keeps an alias edit ahead of a callback registered after injection', () => {
    const alias = new InjectionToken<Child>('alias');
    TestBed.configureTestingModule({
      providers: [
        { provide: Child, useClass: MockComponent(Child) },
        { provide: alias, useExisting: Child },
      ],
    });
    const supplied = ngMocks.get(alias);
    const replacement = () => 'updated';
    ngMocks.stub(supplied, { echo: replacement });
    expect(ngMocks.get(Child)).toBe(supplied);
    MockInstance(Child, instance => ({
      echo: () => instance.plain,
    }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    expect(ngMocks.get(nodes[0], Child).echo).toBe(replacement);
    expect(ngMocks.get(nodes[1], Child).echo).toBe(replacement);
  });

  it('keeps callbacks local when reusing the supplied mock after reset', () => {
    MockInstance(Child, instance => ({
      read: () => instance.plain,
    }));
    const supplied = ngMocks.get(Child);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.read()).toBe('A');
    expect(second.read()).toBe('B');
    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
  });

  it('keeps callbacks local when the provider predates the mock declaration', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => ({
      read: () => instance.plain,
    }));
    const supplied = ngMocks.get(Child);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.read()).toBe('A');
    expect(second.read()).toBe('B');
    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
  });

  it('keeps callbacks local when a previously rendered child supplies the mock', () => {
    MockInstance(Child, instance => ({
      read: () => instance.plain,
    }));
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const supplied = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(supplied.read()).toBe('A');
    const replacement = () => 'updated';
    ngMocks.stub(supplied, { echo: replacement });
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const nodes = ngMocks.findAll(next, Child);
    expect(ngMocks.get(nodes[0], Child).read()).toBe('A');
    expect(ngMocks.get(nodes[1], Child).read()).toBe('B');
    expect(ngMocks.get(nodes[0], Child).echo).toBe(replacement);
    expect(ngMocks.get(nodes[1], Child).echo).toBe(replacement);
  });

  it('keeps the partial ahead of defaults when reusing a rendered child', () => {
    ngMocks.defaultMock(Child, () => ({ echo: () => 'default' }));
    try {
      ngMocks.get(Child);
      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const supplied = ngMocks.get(
        ngMocks.find(fixture, Child),
        Child,
      );
      expect(supplied.echo).toBe(echo);
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        declarations: [Parent, MockComponent(Child)],
        providers: [{ provide: Child, useValue: supplied }],
      });
      expect(ngMocks.get(Child)).toBe(supplied);
      MockInstance(Child, instance => {
        const value = instance.echo();
        return { read: () => value };
      });

      const next = TestBed.createComponent(Parent);
      next.detectChanges();
      const nodes = ngMocks.findAll(next, Child);
      const first = ngMocks.get(nodes[0], Child);
      const second = ngMocks.get(nodes[1], Child);
      expect(first.echo).toBe(echo);
      expect(second.echo).toBe(echo);
      expect(first.read()).toBe('configured');
      expect(second.read()).toBe('configured');
    } finally {
      ngMocks.defaultMock(Child);
    }
  });

  it('leaves a cleared callback off a child reused as a provider', () => {
    MockInstance(Child, instance => ({
      read: () => instance.plain,
    }));
    ngMocks.get(Child);
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const supplied = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(supplied.read()).toBe('A');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [{ provide: Child, useValue: supplied }],
    });
    expect(ngMocks.get(Child)).toBe(supplied);
    MockInstance(Child);

    const next = TestBed.createComponent(Parent);
    next.detectChanges();
    const nodes = ngMocks.findAll(next, Child);
    expect(ngMocks.get(nodes[0], Child).read()).toBeUndefined();
    expect(ngMocks.get(nodes[1], Child).read()).toBeUndefined();
  });

  it('reads the replacement provider method in a late callback', () => {
    const seed = ngMocks.get(Child);
    let calls = 0;
    const replacement = () => {
      calls += 1;
      return 'updated';
    };
    ngMocks.stub(seed, { echo: replacement });
    MockInstance(Child, instance => {
      // Capture the value while each child initializes, before any inputs are bound.
      const value = instance.echo();
      return { read: () => value };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.read()).toBe('updated');
    expect(second.read()).toBe('updated');
    expect(first.echo).toBe(replacement);
    expect(second.echo).toBe(replacement);
    expect(calls).toBe(2);
  });

  it('reads an edited method outside the provider partial in a late callback', () => {
    const seed = ngMocks.get(Child);
    const replacement = () => 'updated';
    ngMocks.stub(seed, { read: replacement });
    MockInstance(Child, instance => {
      const value = instance.read();
      return { echo: () => value };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo()).toBe('updated');
    expect(second.echo()).toBe('updated');
    expect(first.read).toBe(replacement);
    expect(second.read).toBe(replacement);
    expect(seed.echo).toBe(echo);
  });

  it('reads an edited method in a late callback without a provider partial', () => {
    TestBed.configureTestingModule({
      providers: [MockProvider(Child)],
    });
    const seed = ngMocks.get(Child);
    const replacement = () => 'updated';
    ngMocks.stub(seed, { read: replacement });
    MockInstance(Child, instance => {
      // Read the injected edit before Angular binds the input of each child.
      const value = instance.read();
      return { echo: () => value + instance.plain };
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo()).toBe('updatedA');
    expect(second.echo()).toBe('updatedB');
    expect(first.read).toBe(replacement);
    expect(second.read).toBe(replacement);
    expect(seed.echo()).toBeUndefined();
  });

  it('keeps the provider method when MockInstance sets another method', () => {
    MockInstance(Child, instance => ({
      read: () => instance.plain,
    }));
    const seed = ngMocks.get(Child);
    expect(seed.echo).toBe(echo);
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    // Only the injected provider receives echo. Each child creates its own read callback.
    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
    expect(first.read()).toBe('A');
    expect(second.read()).toBe('B');
    expect(seed.read()).toBeUndefined();
  });

  it('keeps the provider method ahead of a default mock', () => {
    ngMocks.defaultMock(Child, () => ({ echo: () => 'default' }));
    try {
      expect(ngMocks.get(Child).echo).toBe(echo);
      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, Child);
      const first = ngMocks.get(nodes[0], Child);
      const second = ngMocks.get(nodes[1], Child);

      expect(first.echo).toBe(echo);
      expect(second.echo).toBe(echo);
    } finally {
      ngMocks.defaultMock(Child);
    }
  });

  it('uses the local callback when MockInstance overrides the same method', () => {
    MockInstance(Child, instance => ({
      echo: () => instance.plain,
    }));
    const seed = ngMocks.get(Child);
    expect(seed.echo()).toBeUndefined();
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
  });
});
