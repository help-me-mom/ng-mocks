import { Component, EventEmitter, Output } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-14924-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class Child {
  @Output() public readonly changed = new EventEmitter<string>();

  public echo() {
    return 'real';
  }
}

@Component({
  selector: 'target-14924-parent',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template:
    '<target-14924-child></target-14924-child><target-14924-child></target-14924-child>',
})
class Parent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:outputs', () => {
  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  it('keeps output events local without seed injection', () => {
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Child)
      .map(node => ngMocks.get(node, Child));
    expect(children.length).toBe(2);
    const events: string[] = [];
    children[1].changed.subscribe(value => events.push(value));
    children[0].changed.emit('left');
    expect(events).toEqual([]);
    expect(children[0].changed).not.toBe(children[1].changed);
  });

  it('keeps output events local after stubbing an unrelated method', () => {
    const seed = ngMocks.get(Child);
    const echo = () => 'stubbed';
    ngMocks.stub(seed, { echo });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Child)
      .map(node => ngMocks.get(node, Child));
    expect(children.length).toBe(2);
    expect(children[0].echo).toBe(echo);
    expect(children[1].echo).toBe(echo);
    const events: string[] = [];
    children[1].changed.subscribe(value => events.push(value));
    children[0].changed.emit('left');
    expect(events).toEqual([]);
    expect(children[0].changed).not.toBe(children[1].changed);
  });

  it('replays an explicitly replaced output', () => {
    const changed = new EventEmitter<string>();
    ngMocks.stub(ngMocks.get(Child), { changed });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Child)
      .map(node => ngMocks.get(node, Child));
    expect(children[0].changed).toBe(changed);
    expect(children[1].changed).toBe(changed);
  });

  it('replays an output explicitly borrowed from another mock', () => {
    const child = MockComponent(Child);
    const changed = new child().changed;
    ngMocks.stub(ngMocks.get(Child), { changed });

    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Child)
      .map(node => ngMocks.get(node, Child));
    expect(children[0].changed).toBe(changed);
    expect(children[1].changed).toBe(changed);
  });
});
