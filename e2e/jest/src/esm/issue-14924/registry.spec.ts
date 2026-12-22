import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockComponent, MockInstance, ngMocks } from 'ng-mocks';

@Component({
  selector: 'issue-14924-esm-method',
  standalone: false,
  template: '',
})
class Child {
  @Input() public plain = '';
  public read = () => 'real';

  public echo(): string {
    return 'real';
  }
}

@Component({
  standalone: false,
  template: `
    <issue-14924-esm-method plain="A"></issue-14924-esm-method>
    <issue-14924-esm-method plain="B"></issue-14924-esm-method>
  `,
})
class Parent {
  public esmQueueParent(): void {}
}

/**
 * Native ESM exposes the Jest registry independently of the configured spy factory.
 * A registry reset must clear a queued return even if a callback replaces the named method.
 * @see https://github.com/help-me-mom/ng-mocks/issues/14924
 */
describe('issue-14924:ESM registry', () => {
  MockInstance.scope();

  it('keeps an unnamed replacement cleared without changing its name', () => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
    MockInstance(Child, () => ({
      echo: jest.fn<Child['echo']>().mockReturnValueOnce('initial'),
    }));
    const seed = TestBed.inject(Child);
    expect(jest.mocked(seed.echo).getMockName()).toBe('jest.fn()');
    jest.resetAllMocks();

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const [first, second] = ngMocks.findInstances(fixture, Child);
    expect(first.echo).toBe(seed.echo);
    expect(second.echo).toBe(seed.echo);
    expect(first.echo()).toBeUndefined();
    expect(second.echo()).toBeUndefined();
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });

  it('clears a queued return on a field with no generated method', () => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
    MockInstance(Child, () => ({
      read: jest.fn<Child['read']>().mockReturnValueOnce('initial'),
    }));
    const seed = TestBed.inject(Child);
    jest.resetAllMocks();

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const [first, second] = ngMocks.findInstances(fixture, Child);
    expect(first.read).toBe(seed.read);
    expect(second.read).toBe(seed.read);
    expect(first.read()).toBeUndefined();
    expect(second.read()).toBeUndefined();
    expect(seed.read).toHaveBeenCalledTimes(2);
  });
});
