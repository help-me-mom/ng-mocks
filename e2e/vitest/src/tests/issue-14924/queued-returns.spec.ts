import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  MockComponent,
  MockInstance,
  MockProvider,
  MockService,
  ngMocks,
} from 'ng-mocks';
import { vi } from 'vitest';

@Component({
  selector: 'child-queue-14924',
  standalone: false,
  template: '',
})
class Child {
  public echo(): string {
    return 'real';
  }
}

@Component({
  standalone: false,
  template: '<child-queue-14924></child-queue-14924>',
})
class Parent {}

/**
 * Vitest exposes the next queued return as the current implementation.
 * MockService observes the provider default before an edit adds a queued return.
 * A local queue must not turn a single-use provider response into a permanent default.
 * @see https://github.com/help-me-mom/ng-mocks/issues/14924
 */
describe('issue-14924:provider queue', () => {
  MockInstance.scope();

  it('uses the updated default without draining the provider queue', () => {
    const echo = vi
      .mocked(MockService(Child).echo)
      .mockReturnValueOnce('queued')
      .mockReturnValue('updated');
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      vi.mocked(instance.echo).mockReturnValueOnce('child');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const local = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(local.echo()).toBe('child');
    expect(local.echo()).toBe('updated');
    expect(echo).not.toHaveBeenCalled();
    expect(seed.echo()).toBe('queued');
    expect(seed.echo()).toBe('updated');
  });

  it('keeps the original fallback behind a pending provider response', () => {
    const echo = vi
      .mocked(MockService(Child).echo)
      .mockReturnValue('provided')
      .mockReturnValueOnce('once');
    TestBed.configureTestingModule({
      declarations: [Parent, MockComponent(Child)],
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      vi.mocked(instance.echo).mockReturnValueOnce('child');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const local = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(local.echo()).toBe('child');
    expect(local.echo()).toBe('provided');
    expect(local.echo()).toBe('provided');
    expect(echo).not.toHaveBeenCalled();
    expect(seed.echo()).toBe('once');
    expect(seed.echo()).toBe('provided');
  });
});
