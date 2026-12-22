import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockComponent, MockInstance, ngMocks } from 'ng-mocks';

@Component({
  selector: 'issue-14924-jest-queue-child',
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
    <issue-14924-jest-queue-child
      plain="A"
    ></issue-14924-jest-queue-child>
    <issue-14924-jest-queue-child
      plain="B"
    ></issue-14924-jest-queue-child>
  `,
})
class Parent {
  public jestQueueParent(): void {}
}

/**
 * A Jest reset clears an unnamed spy's queue without changing the name or default implementation.
 * Each child keeps its own queue when Jest only clears the call history.
 * @see https://github.com/help-me-mom/ng-mocks/issues/14924
 */
describe('issue-14924:jest queued returns', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  it('keeps the queue cleared when the registry resets an unnamed spy', () => {
    MockInstance(Child, () => ({
      echo: jest.fn<Child['echo']>().mockReturnValueOnce('initial'),
    }));
    const seed = TestBed.inject(Child);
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

  it('keeps the queue cleared with automatic spies disabled', () => {
    ngMocks.autoSpy('default');
    try {
      MockInstance(Child, () => ({
        echo: jest.fn<Child['echo']>().mockReturnValueOnce('initial'),
      }));
      const seed = TestBed.inject(Child);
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
    } finally {
      ngMocks.autoSpy('reset');
    }
  });

  it('keeps separate queues when only call history was cleared', () => {
    MockInstance(Child, () => ({
      echo: jest.fn<Child['echo']>().mockReturnValueOnce('initial'),
    }));
    const seed = TestBed.inject(Child);
    jest.clearAllMocks();

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const nodes = ngMocks.findAll(fixture, Child);
    const first = ngMocks.get(nodes[0], Child);
    const second = ngMocks.get(nodes[1], Child);
    expect(first.echo()).toBe('initial');
    expect(second.echo()).toBe('initial');
    expect(seed.echo).not.toHaveBeenCalled();
  });
});
