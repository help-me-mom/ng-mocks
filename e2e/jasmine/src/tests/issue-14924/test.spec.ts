import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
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

  public echo(value: string): string {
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
describe('issue-14924:jasmine', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  it('shows the supplied Jasmine name to a late callback', () => {
    const echo = spyOn(new Child(), 'echo');
    echo.and.identity = 'supplied';
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      const local = ngMocks.stub<jasmine.Spy<Child['echo']>>(
        instance,
        'echo',
      );
      expect(local.and.identity).toBe('supplied');
    });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    expect(seed.echo).toBe(echo);
    expect(echo).not.toHaveBeenCalled();
  });

  it('replays an argument match added to the injected spy', () => {
    MockInstance(Child, instance => {
      ngMocks
        .stub<jasmine.Spy<Child['echo']>>(instance, 'echo')
        .and.returnValue('default');
    });
    const seed = TestBed.inject(Child);
    // Jasmine stores this strategy separately from the default strategy.
    ngMocks
      .stub<jasmine.Spy<Child['echo']>>(seed, 'echo')
      .withArgs('match')
      .and.returnValue('configured');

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
    const matches: Array<jasmine.SpyAnd<Child['echo']>> = [];
    MockInstance(Child, instance => {
      const echo = ngMocks.stub<jasmine.Spy<Child['echo']>>(
        instance,
        'echo',
      );
      const match = echo.withArgs('match').and;
      match.returnValue('initial');
      matches.push(match);
    });
    const seed = TestBed.inject(Child);
    // Change the injected spy's return value without calling withArgs again.
    matches[0].returnValue('configured');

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

  it('keeps each child callback after looking up an existing argument match', () => {
    const matches: Array<jasmine.SpyAnd<Child['echo']>> = [];
    MockInstance(Child, instance => {
      const echo = ngMocks.stub<jasmine.Spy<Child['echo']>>(
        instance,
        'echo',
      );
      const match = echo.withArgs('read').and;
      match.callFake(() => instance.plain);
      matches.push(match);
    });
    const seed = TestBed.inject(Child);
    // Jasmine returns the existing strategy without changing its implementation.
    const echo = ngMocks.stub<jasmine.Spy<Child['echo']>>(
      seed,
      'echo',
    );
    expect(echo.withArgs('read').and).toBe(matches[0]);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(seed.echo).not.toHaveBeenCalled();
  });

  it('keeps the provider fallback for unmatched arguments on each child', () => {
    const echo = ngMocks.stub<jasmine.Spy<Child['echo']>>(
      { echo: (value: string) => value },
      'echo',
    );
    echo.and.returnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      // Only the matching call reads the input of this child.
      ngMocks
        .stub<jasmine.Spy<Child['echo']>>(instance, 'echo')
        .withArgs('read')
        .and.callFake(() => instance.plain);
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(first.echo('other')).toBe('provided');
    expect(second.echo('other')).toBe('provided');
    expect(seed.echo).not.toHaveBeenCalled();
  });

  it('keeps a provider argument match when each child adds another match', () => {
    const echo = ngMocks.stub<jasmine.Spy<Child['echo']>>(
      { echo: (value: string) => value },
      'echo',
    );
    echo.and.returnValue('provided');
    echo.withArgs('saved').and.returnValue('special');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      // Only the new match depends on the input of this child.
      ngMocks
        .stub<jasmine.Spy<Child['echo']>>(instance, 'echo')
        .withArgs('read')
        .and.callFake(() => instance.plain);
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo('saved')).toBe('special');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(first.echo('saved')).toBe('special');
    expect(second.echo('saved')).toBe('special');
    expect(echo).toHaveBeenCalledTimes(1);
  });

  it('records calls to an unconfigured MockService spy in a late callback', () => {
    const echo = MockService<jasmine.SpyObj<Child>>(Child).echo;
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    // Each child calls the provider spy without changing its strategy.
    MockInstance(Child, instance => {
      instance.echo('read');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(seed.echo).toBe(echo);
    expect(first.echo).toBe(echo);
    expect(second.echo).toBe(echo);
    expect(echo).toHaveBeenCalledTimes(2);
    expect(echo).toHaveBeenCalledWith('read');
  });

  it('records a late callback reading a configured argument match on the provider', () => {
    const echo = MockService<jasmine.SpyObj<Child>>(Child).echo;
    echo.withArgs('saved').and.returnValue('special');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      expect(instance.echo('saved')).toBe('special');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    expect(
      ngMocks.get(ngMocks.find(fixture, Child), Child).echo,
    ).toBe(seed.echo);
    expect(echo).toHaveBeenCalledTimes(2);
    expect(echo).toHaveBeenCalledWith('saved');
  });

  it('keeps a MockService argument match when a child changes the default', () => {
    const echo = MockService<jasmine.SpyObj<Child>>(Child).echo;
    echo.and.returnValue('provided');
    echo.withArgs('saved').and.returnValue('special');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      ngMocks
        .stub<jasmine.Spy<Child['echo']>>(instance, 'echo')
        .and.callFake(() => instance.plain);
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo('saved')).toBe('special');
    expect(second.echo('saved')).toBe('special');
    expect(first.echo('other')).toBe('A');
    expect(second.echo('other')).toBe('B');
    expect(seed.echo('other')).toBe('provided');
  });

  it('calls the original provider method through each child spy', () => {
    const echo = spyOn(new Child(), 'echo');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      // Each local spy needs the original method when the callback selects callThrough.
      ngMocks
        .stub<jasmine.Spy<Child['echo']>>(instance, 'echo')
        .and.callThrough();
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);
    expect(seed.echo('seed')).toBe('seed');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo).not.toBe(second.echo);
    expect(first.echo('first')).toBe('first');
    expect(second.echo('second')).toBe('second');
    expect(first.echo).toHaveBeenCalledTimes(1);
    expect(second.echo).toHaveBeenCalledTimes(1);
    expect(echo).toHaveBeenCalledTimes(1);
  });

  it('keeps an external match when the same callback adds a match before injection', () => {
    const echo = spyOn(new Child(), 'echo');
    echo.and.returnValue('provided');
    echo.withArgs('saved').and.returnValue('special');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      ngMocks
        .stub<jasmine.Spy<Child['echo']>>(instance, 'echo')
        .withArgs('read')
        .and.callFake(() => instance.plain);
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

  it('keeps an argument match configured on a MockService spy before registration', () => {
    const echo = MockService<jasmine.SpyObj<Child>>(Child).echo;
    echo.and.returnValue('provided');
    echo.withArgs('saved').and.returnValue('special');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    MockInstance(Child, instance => {
      ngMocks
        .stub<jasmine.Spy<Child['echo']>>(instance, 'echo')
        .withArgs('read')
        .and.callFake(() => instance.plain);
    });
    const seed = TestBed.inject(Child);
    expect(seed.echo).toBe(echo);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    // MockService records the earlier match so each child can use it independently.
    expect(first.echo('saved')).toBe('special');
    expect(second.echo('saved')).toBe('special');
    expect(echo).not.toHaveBeenCalled();
    expect(seed.echo('read')).toBeUndefined();
    expect(seed.echo('other')).toBe('provided');
  });

  it('keeps an argument match local to each child', () => {
    MockInstance(Child, instance => {
      // Read the input after Angular binds it to this child.
      ngMocks
        .stub<jasmine.Spy<Child['echo']>>(instance, 'echo')
        .withArgs('read')
        .and.callFake(() => instance.plain);
    });
    const seed = TestBed.inject(Child);

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(seed.echo).not.toHaveBeenCalled();
  });
});
