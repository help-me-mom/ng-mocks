import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockInstance, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-14924-child',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class Child {
  public value = 0;
}

@Component({
  selector: 'target-14924-parent',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template:
    '<target-14924-child></target-14924-child><target-14924-child></target-14924-child>',
})
class Parent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:generated accessors', () => {
  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  it('keeps a new getter local when MockInstance supplied the same setter to siblings', () => {
    MockInstance.remember();
    try {
      const source = { value: 0 };
      const setter = ngMocks.stub(source, 'value', 'set');
      MockInstance(Child, 'value', setter, 'set');
      const fixture = TestBed.createComponent(Parent);
      fixture.detectChanges();
      const children = ngMocks
        .findAll(fixture, Child)
        .map(node => ngMocks.get(node, Child));

      ngMocks.stub(children[0], 'value', 'get');
      children[0].value = 1;
      children[1].value = 2;
      source.value = 3;
      expect(children[0].value).toBe(1);
      expect(ngMocks.stub(children[1], 'value', 'set')).toBe(setter);
    } finally {
      MockInstance.restore();
    }
  });

  it('keeps a new setter local after replaying a getter', () => {
    const seed = ngMocks.get(Child);
    ngMocks.stub(seed, 'value', 'get');
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Child)
      .map(node => ngMocks.get(node, Child));

    // Completing a pair must only connect accessors on the same child.
    ngMocks.stub(children[0], 'value', 'set');
    children[0].value = 1;
    expect(children[0].value).toBe(1);
    expect(children[1].value).toBeUndefined();
    expect(seed.value).toBeUndefined();
  });

  it('keeps a new getter local after replaying a setter', () => {
    const seed = ngMocks.get(Child);
    ngMocks.stub(seed, 'value', 'set');
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Child)
      .map(node => ngMocks.get(node, Child));

    ngMocks.stub(children[0], 'value', 'get');
    children[0].value = 1;
    children[1].value = 2;
    seed.value = 3;
    expect(children[0].value).toBe(1);
  });

  it('keeps a new setter on the injected mock local after rendering', () => {
    const seed = ngMocks.get(Child);
    ngMocks.stub(seed, 'value', 'get');
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);

    ngMocks.stub(seed, 'value', 'set');
    seed.value = 1;
    expect(seed.value).toBe(1);
    expect(child.value).toBeUndefined();
  });

  it('keeps a new getter on the injected mock local after rendering', () => {
    const seed = ngMocks.get(Child);
    ngMocks.stub(seed, 'value', 'set');
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const child = ngMocks.get(ngMocks.find(fixture, Child), Child);

    ngMocks.stub(seed, 'value', 'get');
    seed.value = 1;
    child.value = 2;
    expect(seed.value).toBe(1);
  });
});
