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
  selector: 'issue-14924-jest-provider-match',
  standalone: false,
  template: '',
})
class Child {
  @Input() public plain = '';

  public echo(value = 'real'): string {
    return value;
  }
}

@Component({
  standalone: false,
  template: `
    <issue-14924-jest-provider-match
      plain="A"
    ></issue-14924-jest-provider-match>
    <issue-14924-jest-provider-match
      plain="B"
    ></issue-14924-jest-provider-match>
  `,
})
class Parent {
  public jestProviderMatchParent(): void {}
}

/**
 * MockService observes a spy's argument matches before the provider is registered.
 * Changing each child's default must keep that match and leave the provider default intact.
 * @see https://github.com/help-me-mom/ng-mocks/issues/14924
 */
describe('issue-14924:Jest provider matches', () => {
  MockInstance.scope();

  it('keeps a MockService argument match when a child changes the default', () => {
    const echo = jest
      .mocked(MockService(Child).echo)
      .mockReturnValue('provided');
    echo.whenCalledWith('saved').mockReturnValue('special');
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [MockProvider(Child, { echo })],
    });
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

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(first.echo('saved')).toBe('special');
    expect(second.echo('saved')).toBe('special');
    expect(seed.echo).not.toHaveBeenCalled();
    expect(seed.echo('read')).toBe('provided');
  });

  it('uses the child default after an argument match is reset', () => {
    const echo = jest
      .mocked(MockService(Child).echo)
      .mockReturnValue('provided');
    echo
      .whenCalledWith('saved')
      .mockReturnValue('special')
      .mockReset();
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [MockProvider(Child, { echo })],
    });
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

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(first.echo('saved')).toBe('A');
    expect(second.echo('saved')).toBe('B');
    expect(seed.echo).not.toHaveBeenCalled();
    expect(seed.echo('read')).toBe('provided');
  });

  it('uses the child default after Jest resets all mocks', () => {
    const echo = jest
      .mocked(MockService(Child).echo)
      .mockReturnValue('provided');
    echo.whenCalledWith('saved').mockReturnValue('special');
    jest.resetAllMocks();
    echo.mockReturnValue('provided');
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [MockProvider(Child, { echo })],
    });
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

    expect(first.echo('read')).toBe('A');
    expect(second.echo('read')).toBe('B');
    expect(first.echo('saved')).toBe('A');
    expect(second.echo('saved')).toBe('B');
    expect(seed.echo).not.toHaveBeenCalled();
    expect(seed.echo('read')).toBe('provided');
  });
});
