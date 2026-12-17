import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import {
  MockComponent,
  MockInstance,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'issue-14924-child',
  standalone: false,
  template: '',
})
class Child {
  @Input() public plain = '';

  public echo(): string {
    return 'real';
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
describe('issue-14924:esm', () => {
  MockInstance.scope();

  it('uses the ESM spy factory for each child after injection', () => {
    const echo = jest.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    // Native ESM supplies Jest through the factory in setup-jest-esm.ts.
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
    expect(echo).not.toHaveBeenCalled();
    expect(seed.echo()).toBe('provided');
  });

  it('retains the supplied Jest API without a registered factory', () => {
    // Remove the setup registration so this run has no way to create a Jest spy.
    ngMocks.autoSpy('reset');
    try {
      const echo = jest
        .fn<Child['echo']>()
        .mockReturnValue('provided');
      TestBed.configureTestingModule({
        declarations: [Parent, MockComponent(Child)],
        providers: [MockProvider(Child, { echo })],
      });
      TestBed.inject(Child);
      MockInstance(Child, instance => {
        jest
          .mocked(instance.echo)
          .mockImplementation(() => 'configured');
      });

      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const nodes = ngMocks.findAll(fixture, Child);
      expect(ngMocks.get(nodes[0], Child).echo()).toBe('configured');
      expect(ngMocks.get(nodes[1], Child).echo()).toBe('configured');
    } finally {
      ngMocks.autoSpy(name => jest.fn().mockName(name));
    }
  });

  it('configures a supplied ESM spy when autoSpy is disabled', () => {
    ngMocks.autoSpy('default');
    try {
      const echo = jest
        .fn<Child['echo']>()
        .mockReturnValue('provided');
      TestBed.configureTestingModule({
        declarations: [Parent, MockComponent(Child)],
        providers: [MockProvider(Child, { echo })],
      });
      const seed = TestBed.inject(Child);
      // The supplied spy must keep its Jest API without a global Jest object.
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
      expect(echo).not.toHaveBeenCalled();
      expect(seed.echo()).toBe('provided');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
