import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-14924-child',
  standalone: false,
  template: '',
})
class Child {
  public readonly label = input('');

  public echo() {
    return 'real';
  }
}

@Component({
  selector: 'target-14924-parent',
  standalone: false,
  template:
    '<target-14924-child label="left"></target-14924-child><target-14924-child label="right"></target-14924-child>',
})
class Parent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:signal inputs', () => {
  beforeEach(() => {
    const child = MockComponent(Child);
    TestBed.configureTestingModule({
      declarations: [Parent, child],
      providers: [{ provide: Child, useClass: child }],
    });
  });

  const definition = (
    Child as typeof Child & {
      ɵcmp?: { inputs?: { label?: unknown } };
    }
  ).ɵcmp;
  if (!definition?.inputs?.label) {
    it('needs compiled signal input metadata', () => {
      expect(definition?.inputs?.label).toBeFalsy();
    });

    return;
  }

  it('keeps bound signal values local without seed injection', () => {
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Child)
      .map(node => ngMocks.get(node, Child));
    expect(children[0].label()).toBe('left');
    expect(children[1].label()).toBe('right');
  });

  it('keeps bound signal values local after stubbing an unrelated method', () => {
    const seed = TestBed.inject(Child);
    ngMocks.stub(seed, { echo: () => 'stubbed' });
    const fixture = TestBed.createComponent(Parent);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Child)
      .map(node => ngMocks.get(node, Child));
    expect(children[0].label()).toBe('left');
    expect(children[1].label()).toBe('right');
    expect(children[0].label).not.toBe(children[1].label);
  });
});
