import { Component, EventEmitter, Output } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockInstance, ngMocks } from 'ng-mocks';

@Component({
  selector: 'child-initialized-output',
  ['standalone' as never]: false,
  template: '',
})
class Child {
  @Output() public changed = new EventEmitter<string>();
}

@Component({
  selector: 'parent-initialized-output',
  ['standalone' as never]: false,
  template: '<child-initialized-output></child-initialized-output>',
})
class Parent {}

/**
 * Each MockInstance callback creates a separate output. Emitting before
 * rendering must not copy the provider's subscribers to the rendered child.
 * @see https://github.com/help-me-mom/ng-mocks/issues/14924
 */
describe('issue-14924:initialized outputs', () => {
  MockInstance.scope();

  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
    MockInstance(Child, () => ({
      changed: new EventEmitter<string>(),
    }));
  });

  it('keeps subscriptions on the emitter that received them', () => {
    const provider = ngMocks.get(Child);
    const events: string[] = [];
    provider.changed.subscribe(value => events.push(value));
    provider.changed.emit('provider');

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.changed).not.toBe(provider.changed);
    child.changed.emit('child');
    expect(events).toEqual(['provider']);
    provider.changed.emit('again');
    expect(events).toEqual(['provider', 'again']);
  });

  it('keeps an explicitly replaced output shared', () => {
    const output = new EventEmitter<string>();
    const events: string[] = [];
    output.subscribe(value => events.push(value));
    ngMocks.get(Child).changed = output;

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);
    expect(child.changed).toBe(output);
    child.changed.emit('child');
    expect(events).toEqual(['child']);
  });
});
