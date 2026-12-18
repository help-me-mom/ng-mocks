import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import {
  MockComponent,
  MockInstance,
  MockProvider,
  MockService,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'issue-14924-child',
  standalone: false,
  template: '',
})
class Child {
  @Input() public plain = '';

  public read = () => this.plain;
  public value = '';

  public echo(value = 'real'): string {
    return value;
  }
}

@Component({
  standalone: false,
  template: `
    <issue-14924-child plain="A"></issue-14924-child>
    <issue-14924-child plain="B"></issue-14924-child>
  `,
})
class Parent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:jest', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  it('replays a return value queued on the injected spy', () => {
    MockInstance(Child, () => ({ echo: jest.fn<Child['echo']>() }));
    const seed = TestBed.inject(Child);
    // A queued return value leaves the default implementation unchanged.
    jest.mocked(seed.echo).mockReturnValueOnce('configured');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(first.echo()).toBe('configured');
    expect(second.echo()).toBeUndefined();
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });

  it('keeps a configured MockService spy ahead of a default mock for a useValue provider', () => {
    ngMocks.defaultMock(Child, () => ({ echo: () => 'default' }));
    try {
      const seed = MockService(Child);
      // Configure the generated spy without replacing the method on the provider.
      jest.mocked(seed.echo).mockReturnValue('configured');
      TestBed.configureTestingModule({
        providers: [{ provide: Child, useValue: seed }],
      });
      expect(TestBed.inject(Child)).toBe(seed);

      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, Child);
      const first = ngMocks.get(nodes[0], Child);
      const second = ngMocks.get(nodes[1], Child);

      expect(first.echo).toBe(seed.echo);
      expect(second.echo).toBe(seed.echo);
      expect(first.echo()).toBe('configured');
      expect(second.echo()).toBe('configured');
      expect(seed.echo).toHaveBeenCalledTimes(2);
    } finally {
      ngMocks.defaultMock(Child);
    }
  });

  it('keeps an injected spy reset through the Jest registry', () => {
    MockInstance(Child, () => ({
      echo: jest.fn<Child['echo']>().mockReturnValue('initial'),
    }));
    const seed = TestBed.inject(Child);
    expect(seed.echo()).toBe('initial');
    jest.resetAllMocks();
    expect(seed.echo()).toBeUndefined();

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo).toBe(seed.echo);
    expect(child.echo()).toBeUndefined();
  });

  it('keeps a queued return cleared through the Jest registry', () => {
    MockInstance(Child, instance => {
      jest.mocked(instance.echo).mockReturnValueOnce('initial');
    });
    const seed = TestBed.inject(Child);
    // Reset clears the queue. The default implementation is undefined before and after the reset.
    jest.resetAllMocks();

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(first.echo()).toBeUndefined();
    expect(second.echo()).toBeUndefined();
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });

  it('keeps a return value set on the injected provider spy', () => {
    const echo = jest.fn<Child['echo']>();
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      jest.mocked(instance.echo).mockReturnValue('default');
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);
    expect(seed.echo()).toBe('default');
    // Initializing each child must preserve the later change to the shared spy.
    jest.mocked(seed.echo).mockReturnValue('explicit');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
    expect(first.echo()).toBe('explicit');
    expect(second.echo()).toBe('explicit');
    expect(seed.echo()).toBe('explicit');
  });

  it('replays an explicit return value set on a frozen spy', () => {
    MockInstance(Child, () => {
      const echo = jest
        .fn<Child['echo']>()
        .mockReturnValue('initial');
      Object.freeze(echo);
      return { echo };
    });
    const seed = TestBed.inject(Child);
    jest.mocked(seed.echo).mockReturnValue('explicit');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const first = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(first.echo).toBe(seed.echo);
    expect(first.echo()).toBe('explicit');
  });

  it('uses the provider return value after clearing MockInstance', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      jest.mocked(instance.echo).mockReturnValue('customized');
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);
    expect(seed.echo()).toBe('customized');

    // Clearing the callback affects future children. The injected spy keeps its return value.
    MockInstance(Child);
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo()).toBe('provided');
    expect(second.echo()).toBe('provided');
    expect(seed.echo()).toBe('customized');
    expect(echo).toHaveBeenCalledTimes(2);
  });

  it('keeps a cleared argument match on the injected spy when children add another match', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .whenCalledWith('old')
        .mockReturnValue('initial');
    });
    const seed = TestBed.inject(Child);

    // The old match belongs to the injected spy. Each child starts with the provider default.
    MockInstance(Child);
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .whenCalledWith('new')
        .mockImplementation(() => instance.plain);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('new')).toBe('A');
    expect(second.echo('new')).toBe('B');
    expect(first.echo('old')).toBe('provided');
    expect(second.echo('old')).toBe('provided');
    expect(echo).not.toHaveBeenCalled();
    expect(seed.echo('old')).toBe('initial');
    expect(seed.echo('new')).toBe('provided');
  });

  it('preserves both names of a provider spy customized on each child', () => {
    const echo = jest.fn<Child['echo']>();
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo, read: echo })],
    });
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .mockImplementation(() => instance.plain);
    });
    const seed = TestBed.inject(Child);
    expect(seed.read).toBe(seed.echo);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.read).toBe(first.echo);
    expect(second.read).toBe(second.echo);
    expect(first.read()).toBe('A');
    expect(second.read()).toBe('B');
    expect(seed.echo).not.toHaveBeenCalled();
  });

  it('consumes an injected spy queue when a late callback reads the provider', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    jest.mocked(seed.echo).mockReturnValueOnce('first');
    MockInstance(Child, instance => ({ value: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.value).toBe('first');
    expect(second.value).toBe('provided');
    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
    expect(echo).toHaveBeenCalledTimes(2);
    expect(seed.echo()).toBe('provided');
  });

  it('consumes the MockService spy factory queue once across both children', () => {
    ngMocks.autoSpy(() =>
      jest
        .fn<Child['echo']>()
        .mockReturnValue('fallback')
        .mockReturnValueOnce('first'),
    );
    try {
      const echo = MockService(Child).echo;
      TestBed.configureTestingModule({
        providers: [MockProvider(Child, { echo })],
      });
      const seed = TestBed.inject(Child);
      // Both callbacks must read the same queue on the injected spy.
      MockInstance(Child, instance => ({ value: instance.echo() }));

      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, Child);
      const first = ngMocks.get(nodes[0], Child);
      const second = ngMocks.get(nodes[1], Child);
      expect(first.value).toBe('first');
      expect(second.value).toBe('fallback');
      expect(first.echo).toBe(echo);
      expect(second.echo).toBe(echo);
      expect(echo).toHaveBeenCalledTimes(2);
      expect(seed.echo()).toBe('fallback');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('isolates a late implementation when the factory returns the same Jest spy', () => {
    const shared = jest
      .fn<Child['echo']>()
      .mockReturnValue('provided');
    ngMocks.autoSpy(() => shared);
    try {
      const echo = MockService(Child).echo;
      TestBed.configureTestingModule({
        providers: [MockProvider(Child, { echo })],
      });
    } finally {
      ngMocks.autoSpy('reset');
    }

    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .mockImplementation(() => instance.plain);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
    expect(first.echo).not.toBe(second.echo);
    expect(seed.echo).toBe(shared);
    expect(seed.echo()).toBe('provided');
  });

  it('reads the provider when the MockService factory returns the same spy', () => {
    const shared = jest
      .fn<Child['echo']>()
      .mockReturnValue('provided');
    ngMocks.autoSpy(() => shared);
    try {
      const echo = MockService(Child).echo;
      TestBed.configureTestingModule({
        providers: [MockProvider(Child, { echo })],
      });
    } finally {
      ngMocks.autoSpy('reset');
    }

    const seed = TestBed.inject(Child);
    // A fallback on the shared spy must not call the same spy again.
    MockInstance(Child, instance => ({ value: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.value).toBe('provided');
    expect(second.value).toBe('provided');
    expect(first.echo).toBe(shared);
    expect(second.echo).toBe(shared);
    expect(shared).toHaveBeenCalledTimes(2);
    expect(seed.echo()).toBe('provided');
  });

  it('consumes a return queued on a retained provider match in a late callback', () => {
    const echo = ngMocks.stub<jest.Mock<Child['echo']>>(
      { echo: () => '' },
      'echo',
    );
    const match = echo
      .whenCalledWith('saved')
      .mockReturnValue('fallback');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    // Both children read the same match. Only the first call consumes the queued value.
    match.mockReturnValueOnce('first');
    MockInstance(Child, instance => ({
      value: instance.echo('saved'),
    }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.value).toBe('first');
    expect(second.value).toBe('fallback');
    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
    expect(echo).toHaveBeenCalledTimes(2);
    expect(match).toHaveBeenCalledTimes(2);
    expect(seed.echo('saved')).toBe('fallback');
  });

  it('consumes a return queued after clearing the provider initializer', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      jest.mocked(instance.echo).mockReturnValue('initial');
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child);
    // Both children read the edited spy. Only the first call consumes the queued value.
    jest.mocked(seed.echo).mockReturnValueOnce('first');
    MockInstance(Child, instance => ({ value: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.value).toBe('first');
    expect(second.value).toBe('initial');
    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
    expect(echo).toHaveBeenCalledTimes(2);
    expect(seed.echo()).toBe('initial');
  });

  it('reads the updated spy name in a late MockInstance callback', () => {
    const seed = TestBed.inject(Child);
    jest.mocked(seed.echo).mockName('custom');
    // Capture the name before each child gets the injected spy back.
    MockInstance(Child, instance => ({
      value: jest.mocked(instance.echo).getMockName(),
    }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.value).toBe('custom');
    expect(second.value).toBe('custom');
    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(jest.mocked(seed.echo).getMockName()).toBe('custom');
    expect(seed.echo).not.toHaveBeenCalled();
  });

  it('reads the updated provider return value in a late MockInstance callback', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    jest.mocked(seed.echo).mockReturnValue('explicit');
    // Each child reads the new return value during initialization.
    MockInstance(Child, instance => ({ value: instance.echo() }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.value).toBe('explicit');
    expect(second.value).toBe('explicit');
    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
    expect(seed.value).toBeUndefined();
  });

  it('keeps the provider fallback after each child consumes its queued return', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      // Only the first call reads the input of this child.
      jest
        .mocked(instance.echo)
        .mockImplementationOnce(() => instance.plain);
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
    expect(first.echo()).toBe('provided');
    expect(second.echo()).toBe('provided');
    expect(seed.echo).not.toHaveBeenCalled();
  });

  it('records calls to an unconfigured generated spy in a late callback', () => {
    const seed = TestBed.inject(Child);
    // Both children call the injected spy without changing its implementation.
    MockInstance(Child, instance => {
      instance.echo('read');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(seed.echo).toHaveBeenCalledTimes(2);
    expect(seed.echo).toHaveBeenCalledWith('read');
  });

  it('preserves a generated spy copied to another method by MockInstance', () => {
    MockInstance(Child, instance => ({ read: instance.echo }));
    const seed = TestBed.inject(Child);
    expect(seed.read).toBe(seed.echo);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    // Both names must still use the injected spy when its return value changes after rendering.
    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(first.read).toBe(first.echo);
    expect(second.read).toBe(second.echo);
    jest.mocked(first.echo).mockReturnValue('updated');
    expect(first.read()).toBe('updated');
    expect(second.read()).toBe('updated');
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });

  it('preserves a provider spy copied to another method by MockInstance', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    // The callback reads the method before Angular binds the inputs.
    MockInstance(Child, instance => ({ read: instance.echo }));
    const seed = TestBed.inject(Child);
    expect(seed.read).toBe(echo);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.read).toBe(echo);
    expect(second.read).toBe(echo);
    expect(first.read()).toBe('provided');
    expect(second.read()).toBe('provided');
    expect(echo).toHaveBeenCalledTimes(2);
  });

  it('preserves a provider spy copied by MockInstance after injection', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    // Both children must see the provider spy when the callback copies it.
    MockInstance(Child, instance => ({ read: instance.echo }));

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.read).toBe(echo);
    expect(second.read).toBe(echo);
    expect(first.read()).toBe('provided');
    expect(second.read()).toBe('provided');
    expect(echo).toHaveBeenCalledTimes(2);
    expect(seed.read).toBeUndefined();
  });

  it('configures a provider spy on a function field for each child', () => {
    const read = jest.fn<Child['read']>();
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { read })],
    });
    // The field has no prototype method for MockComponent to mock.
    MockInstance(Child, instance => {
      jest
        .mocked(instance.read)
        .mockImplementation(() => instance.plain);
    });
    const seed = TestBed.inject(Child);
    expect(seed.read).toBe(read);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.read()).toBe('A');
    expect(second.read()).toBe('B');
    expect(seed.read()).toBeUndefined();
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('keeps a provider spy implementation local to each child', () => {
    const echo = jest.fn<Child['echo']>();
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .mockImplementation(() => instance.plain);
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);
    expect(seed.echo()).toBeUndefined();

    // Initializing a child must leave the injected spy bound to the seed.
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
    expect(seed.echo()).toBeUndefined();
    expect(echo).toHaveBeenCalledTimes(2);
  });

  it('keeps a provider spy stored by a generated getter local to each callback', () => {
    const read = jest.fn<Child['read']>().mockReturnValue('provided');
    const partial = { read: () => '' };
    ngMocks.stub(partial, 'read', 'get');
    ngMocks.stub(partial, 'read', 'set');
    partial.read = read;
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      jest
        .mocked(instance.read)
        .mockImplementation(() => instance.plain);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.read()).toBe('A');
    expect(second.read()).toBe('B');
    expect(seed.read()).toBe('provided');
    expect(read).toHaveBeenCalledTimes(1);
  });

  it('keeps a provider argument match when each child adds another match', () => {
    const echo = ngMocks.stub<jest.Mock<Child['echo']>>(
      { echo: () => '' },
      'echo',
    );
    echo.mockReturnValue('provided');
    echo.whenCalledWith('saved').mockReturnValue('special');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .whenCalledWith('read')
        .mockImplementation(() => instance.plain);
    });
    const seed = TestBed.inject(Child);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(first.echo('saved')).toBe('special');
    expect(second.echo('saved')).toBe('special');
    expect(seed.echo).not.toHaveBeenCalled();
  });

  it('keeps an external match when the same callback adds a match before injection', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    echo.whenCalledWith('saved').mockReturnValue('special');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .whenCalledWith('read')
        .mockImplementation(() => instance.plain);
    });
    const seed = TestBed.inject(Child);
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(echo).not.toHaveBeenCalled();
    expect(first.echo('saved')).toBe('special');
    expect(second.echo('saved')).toBe('special');
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });

  it('keeps a Jest argument match configured before MockProvider receives the spy', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    echo.whenCalledWith('saved').mockReturnValue('special');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    // Only the rendered children get the new match.
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .whenCalledWith('read')
        .mockImplementation(() => instance.plain);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(echo).not.toHaveBeenCalled();
    // Jest keeps the original match on the supplied spy.
    expect(first.echo('saved')).toBe('special');
    expect(second.echo('saved')).toBe('special');
    expect(echo).toHaveBeenCalledTimes(2);
    expect(seed.echo).toBe(echo);
    expect(seed.echo('read')).toBe('provided');
    expect(seed.echo('saved')).toBe('special');
  });

  it('keeps an external argument match when TestBed reuses the provider after a reset', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    echo.whenCalledWith('saved').mockReturnValue('special');
    const provider = MockProvider(Child, { echo });
    TestBed.configureTestingModule({ providers: [provider] });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .whenCalledWith('read')
        .mockImplementation(() => instance.plain);
    });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.echo('read')).toBe('A');
    expect(child.echo('saved')).toBe('special');
    expect(seed.echo).toBe(echo);

    // The provider keeps the match that Jest registered before ng-mocks first saw the spy.
    TestBed.resetTestingModule();
    MockInstance(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [provider],
    });
    const nextSeed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .whenCalledWith('read')
        .mockImplementation(() => instance.plain);
    });
    const nextFixture = TestBed.createComponent(Parent);
    nextFixture.detectChanges();
    const nodes = ngMocks.findAll(nextFixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(first.echo('saved')).toBe('special');
    expect(second.echo('saved')).toBe('special');
    expect(nextSeed.echo).toBe(echo);
    expect(nextSeed.echo('read')).toBe('provided');
  });

  it('keeps a provider spy local when the callback only changes rendered children', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    let rendering = false;
    MockInstance(Child, instance => {
      if (rendering) {
        jest
          .mocked(instance.echo)
          .mockImplementation(() => instance.plain);
      }
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);

    // The same callback leaves the injected spy unchanged and configures each child.
    rendering = true;
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
    expect(seed.echo()).toBe('provided');
    expect(echo).toHaveBeenCalledTimes(1);
  });

  it('keeps a provider spy local when MockInstance runs after injection', () => {
    const echo = jest.fn<Child['echo']>();
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);
    // The first child must not configure the injected spy for both children.
    MockInstance(Child, instance => {
      jest
        .mocked(instance.echo)
        .mockImplementation(() => instance.plain);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
    expect(seed.echo()).toBeUndefined();
    expect(echo).toHaveBeenCalledTimes(1);
  });

  it('configures a supplied Jest spy when autoSpy is disabled', () => {
    ngMocks.autoSpy('default');
    try {
      const echo = jest
        .fn<Child['echo']>()
        .mockReturnValue('provided');
      TestBed.configureTestingModule({
        providers: [MockProvider(Child, { echo })],
      });
      const seed = TestBed.inject(Child);
      // The provider supplies the Jest API even when generated methods are plain functions.
      MockInstance(Child, instance => {
        jest
          .mocked(instance.echo)
          .mockImplementation(() => instance.plain);
      });

      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, Child);
      const first = ngMocks.get(nodes[0], Child);
      const second = ngMocks.get(nodes[1], Child);

      expect(first.echo()).toBe('A');
      expect(second.echo()).toBe('B');
      expect(seed.echo).toBe(echo);
      expect(seed.echo()).toBe('provided');
      expect(echo).toHaveBeenCalledTimes(1);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('configures a supplied Jest spy with a custom autoSpy factory', () => {
    ngMocks.autoSpy(() => () => 'generated');
    try {
      const echo = jest
        .fn<Child['echo']>()
        .mockReturnValue('provided');
      TestBed.configureTestingModule({
        providers: [MockProvider(Child, { echo })],
      });
      const seed = TestBed.inject(Child);
      // The supplied spy must keep its Jest API when the custom factory creates plain functions.
      MockInstance(Child, instance => {
        jest
          .mocked(instance.echo)
          .mockImplementation(() => instance.plain);
      });

      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, Child);
      const first = ngMocks.get(nodes[0], Child);
      const second = ngMocks.get(nodes[1], Child);

      expect(first.echo()).toBe('A');
      expect(second.echo()).toBe('B');
      expect(seed.echo).toBe(echo);
      expect(seed.echo()).toBe('provided');
      expect(echo).toHaveBeenCalledTimes(1);
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('retains the match supplied by the spy factory when a child adds another match', () => {
    ngMocks.autoSpy(() => {
      const spy = jest
        .fn<Child['echo']>()
        .mockReturnValue('provided');
      spy.whenCalledWith('saved').mockReturnValue('special');
      return spy;
    });
    try {
      const echo = MockService(Child).echo;
      TestBed.configureTestingModule({
        providers: [MockProvider(Child, { echo })],
      });
      const seed = TestBed.inject(Child);
      MockInstance(Child, instance => {
        jest
          .mocked(instance.echo)
          .whenCalledWith('read')
          .mockImplementation(() => instance.plain);
      });

      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, Child);
      const first = ngMocks.get(nodes[0], Child);
      const second = ngMocks.get(nodes[1], Child);
      expect(first.echo('read')).toBe('A');
      expect(second.echo('read')).toBe('B');
      expect(first.echo('saved')).toBe('special');
      expect(second.echo('saved')).toBe('special');
      expect(seed.echo('read')).toBe('provided');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('keeps the Jest extension from the MockService spy factory on each child', () => {
    ngMocks.autoSpy(() => {
      const spy = jest
        .fn<Child['echo']>()
        .mockReturnValue('provided');
      return Object.assign(spy, {
        answer: (read: () => string) => spy.mockImplementation(read),
      });
    });
    try {
      const echo = MockService(Child).echo;
      TestBed.configureTestingModule({
        providers: [MockProvider(Child, { echo })],
      });
      const seed = TestBed.inject(Child);
      MockInstance(Child, instance => {
        type Echo = { answer(read: () => string): void };
        ngMocks
          .stub<Echo>(instance, 'echo')
          .answer(() => instance.plain);
      });

      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, Child);
      const first = ngMocks.get(nodes[0], Child);
      const second = ngMocks.get(nodes[1], Child);
      expect(first.echo()).toBe('A');
      expect(second.echo()).toBe('B');
      expect(seed.echo).toBe(echo);
      expect(echo).not.toHaveBeenCalled();
      expect(seed.echo()).toBe('provided');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('keeps a provider getter local when MockInstance runs after injection', () => {
    const get = jest.fn<() => string>().mockReturnValue('provided');
    const set = jest.fn<(value: string) => void>();
    const partial = { value: '' };
    ngMocks.stubMember(partial, 'value', get, 'get');
    ngMocks.stubMember(partial, 'value', set, 'set');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, partial)],
    });
    const seed = TestBed.inject(Child);
    // Only the getter depends on each child's input. Keep the provider setter.
    MockInstance(Child, instance => {
      ngMocks
        .stub<jest.Mock<() => string>>(instance, 'value', 'get')
        .mockImplementation(() => instance.plain);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.value).toBe('A');
    expect(second.value).toBe('B');
    expect(seed.value).toBe('provided');
    expect(get).toHaveBeenCalledTimes(1);
    expect(ngMocks.stub(first, 'value', 'set')).toBe(set);
    expect(ngMocks.stub(second, 'value', 'set')).toBe(set);
    first.value = 'written';
    expect(set).toHaveBeenCalledWith('written');
  });

  it('replays a temporary implementation only during the callback', () => {
    MockInstance(Child, instance => ({
      echo: jest.fn<Child['echo']>(() => instance.plain),
    }));
    const seed = TestBed.inject(Child);

    jest.mocked(seed.echo).withImplementation(
      () => 'temporary',
      () => {
        const fixture = TestBed.createComponent(Parent);
        fixture.detectChanges();
        const child = ngMocks.get(
          ngMocks.find(fixture, Child),
          Child,
        );

        expect(child.echo).toBe(seed.echo);
        expect(child.echo()).toBe('temporary');
      },
    );

    // Jest restored the spy. Each new child must read its own input again.
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo).not.toBe(seed.echo);
    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
    expect(seed.echo).toHaveBeenCalledTimes(1);
  });

  it('keeps a queued implementation local to each child', () => {
    MockInstance(Child, instance => {
      // Each auto-spy must read its own input after Angular binds it.
      jest
        .mocked(instance.echo)
        .mockImplementationOnce(() => instance.plain);
    });
    const seed = TestBed.inject(Child);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo()).toBe('A');
    expect(second.echo()).toBe('B');
    expect(first.echo()).toBeUndefined();
    expect(second.echo()).toBeUndefined();
    expect(seed.echo).not.toHaveBeenCalled();
  });

  it('replays an argument match added to the injected spy', () => {
    MockInstance(Child, instance => {
      ngMocks
        .stub<jest.Mock<Child['echo']>>(instance, 'echo')
        .mockReturnValue('default');
    });
    const seed = TestBed.inject(Child);
    // The argument match leaves the default implementation unchanged.
    ngMocks
      .stub<jest.Mock<Child['echo']>>(seed, 'echo')
      .whenCalledWith('match')
      .mockReturnValue('configured');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(first.echo('match')).toBe('configured');
    expect(second.echo('other')).toBe('default');
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });

  it('replays a change to an existing argument match after injection', () => {
    const matches: Array<jest.Mock<Child['echo']>> = [];
    MockInstance(Child, instance => {
      const echo = ngMocks.stub<jest.Mock<Child['echo']>>(
        instance,
        'echo',
      );
      const match = echo.whenCalledWith('match');
      match.mockReturnValue('initial');
      matches.push(match);
    });
    const seed = TestBed.inject(Child);
    // Change the injected spy's return value without calling whenCalledWith again.
    matches[0].mockReturnValue('configured');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('match')).toBe('configured');
    expect(second.echo('match')).toBe('configured');
    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });

  it('keeps a change to an argument match after a temporary implementation', () => {
    const matches: Array<jest.Mock<Child['echo']>> = [];
    MockInstance(Child, instance => {
      const echo = ngMocks.stub<jest.Mock<Child['echo']>>(
        instance,
        'echo',
      );
      const match = echo.whenCalledWith('match');
      match.mockReturnValue('initial');
      matches.push(match);
    });
    const seed = TestBed.inject(Child);
    // Jest restores the main spy. The retained match keeps its own implementation.
    jest.mocked(seed.echo).withImplementation(
      () => 'temporary',
      () => {
        matches[0].mockReturnValue('configured');
      },
    );
    expect(seed.echo('match')).toBe('configured');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('match')).toBe('configured');
    expect(second.echo('match')).toBe('configured');
    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(seed.echo).toHaveBeenCalledTimes(3);
  });

  it('replays a new argument match registered during a temporary implementation', () => {
    MockInstance(Child, instance => {
      const echo = ngMocks.stub<jest.Mock<Child['echo']>>(
        instance,
        'echo',
      );
      echo.mockReturnValue('default');
      echo.whenCalledWith('match').mockReturnValue('initial');
    });
    const seed = TestBed.inject(Child);
    const echo = jest.mocked(seed.echo);
    // Jest restores the default but keeps the new match ahead of the first one.
    echo.withImplementation(
      () => 'temporary',
      () => {
        echo.whenCalledWith('match').mockReturnValue('configured');
      },
    );
    expect(seed.echo('match')).toBe('configured');
    expect(seed.echo('other')).toBe('default');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('match')).toBe('configured');
    expect(second.echo('match')).toBe('configured');
    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(seed.echo).toHaveBeenCalledTimes(4);
  });

  it('keeps a queued return value cleared on the injected spy', () => {
    MockInstance(Child, instance => {
      ngMocks
        .stub<jest.Mock<Child['echo']>>(instance, 'echo')
        .mockReturnValueOnce('initial');
    });
    const seed = TestBed.inject(Child);
    // Reset clears the queue even when the spy has no default implementation.
    ngMocks.stub<jest.Mock<Child['echo']>>(seed, 'echo').mockReset();

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(first.echo()).toBeUndefined();
    expect(second.echo()).toBeUndefined();
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });
});
