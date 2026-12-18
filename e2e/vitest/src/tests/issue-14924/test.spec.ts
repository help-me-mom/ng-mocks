import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  MockComponent,
  MockInstance,
  MockProvider,
  ngMocks,
} from 'ng-mocks';
import { vi } from 'vitest';

@Component({
  selector: 'issue-14924-child',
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
  template: '<issue-14924-child></issue-14924-child>',
})
class Parent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:vitest', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
    MockInstance(Child, instance => {
      vi.mocked(instance.echo).mockReturnValueOnce('first');
    });
  });

  it('keeps the child queue local after calling the injected spy', () => {
    const seed = TestBed.inject(Child);
    // Calling the injected spy consumes only its own queued return value.
    expect(seed.echo()).toBe('first');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const local = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(local.echo()).toBe('first');
    expect(local.echo()).toBeUndefined();
    expect(seed.echo).toHaveBeenCalledTimes(1);
  });

  it('keeps the provider fallback after the child consumes its queued return', () => {
    const echo = vi.fn<Child['echo']>().mockReturnValue('provided');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    // Leave the injected queue intact. Its next return must not become the child's fallback.
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const local = ngMocks.get(ngMocks.find(fixture, Child), Child);

    expect(local.echo()).toBe('first');
    expect(local.echo()).toBe('provided');
    expect(seed.echo).toBe(echo);
    expect(echo).not.toHaveBeenCalled();
    expect(seed.echo()).toBe('first');
    expect(seed.echo()).toBe('provided');
  });

  it('keeps the provider fallback after the injected spy consumes its queued return', () => {
    MockInstance(Child);
    const echo = vi
      .fn<Child['echo']>()
      .mockReturnValue('provided')
      .mockReturnValueOnce('once');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    // Consume the provider's return before the child queues its own.
    expect(seed.echo()).toBe('once');
    MockInstance(Child, instance => {
      vi.mocked(instance.echo).mockReturnValueOnce('child');
    });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const local = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(local.echo()).toBe('child');
    expect(local.echo()).toBe('provided');
    expect(echo).toHaveBeenCalledTimes(1);
    expect(seed.echo()).toBe('provided');
  });

  it('uses the fallback revealed by a provider call inside the late callback', () => {
    MockInstance(Child);
    const echo = vi
      .fn<Child['echo']>()
      .mockReturnValue('provided')
      .mockReturnValueOnce('once');
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      expect(instance.echo()).toBe('once');
      vi.mocked(instance.echo).mockReturnValueOnce('child');
    });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const local = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(local.echo()).toBe('child');
    expect(local.echo()).toBe('provided');
    expect(echo).toHaveBeenCalledTimes(1);
    expect(seed.echo()).toBe('provided');
  });

  it('uses the fallback after a one-time provider error in a late callback', () => {
    MockInstance(Child);
    const echo = vi
      .fn<Child['echo']>()
      .mockReturnValue('provided')
      .mockThrowOnce(new Error('once'));
    TestBed.configureTestingModule({
      providers: [MockProvider(Child, { echo })],
    });
    const seed = TestBed.inject(Child);
    MockInstance(Child, instance => {
      expect(() => instance.echo()).toThrow(new Error('once'));
      vi.mocked(instance.echo).mockReturnValueOnce('child');
    });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const local = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(local.echo()).toBe('child');
    expect(local.echo()).toBe('provided');
    expect(echo).toHaveBeenCalledTimes(1);
    expect(seed.echo()).toBe('provided');
  });

  it('preserves a new fallback behind a queued return value', () => {
    const seed = TestBed.inject(Child);
    // Vitest can report the next queued implementation until the first call.
    vi.mocked(seed.echo).mockReturnValue('after');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const local = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(local.echo).toBe(seed.echo);
    expect(local.echo()).toBe('first');
    expect(local.echo()).toBe('after');
    expect(seed.echo).toHaveBeenCalledTimes(2);
  });
});
