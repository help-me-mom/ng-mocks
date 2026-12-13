import { Component, EventEmitter, Output } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-14924-events',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class Events {
  @Output() public readonly opened = new EventEmitter<string>();
  @Output() public readonly closed = new EventEmitter<string>();
}

@Component({
  selector: 'target-14924-host',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template:
    '<target-14924-events></target-14924-events><target-14924-events></target-14924-events>',
})
class Host {}

// @see https://github.com/help-me-mom/ng-mocks/issues/14924
describe('issue-14924:redirected output', () => {
  it('replays an emitter assigned to another output on the same injected mock', () => {
    const mock = MockComponent(Events);
    TestBed.configureTestingModule({
      declarations: [Host, mock],
      providers: [{ provide: Events, useClass: mock }],
    });
    const seed = ngMocks.get(Events);
    ngMocks.stub(seed, { closed: seed.opened });

    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const children = ngMocks
      .findAll(fixture, Events)
      .map(node => ngMocks.get(node, Events));
    expect(children[0].closed).toBe(seed.opened);
    expect(children[1].closed).toBe(seed.opened);
    expect(children[0].opened).not.toBe(seed.opened);
    expect(children[0].opened).not.toBe(children[1].opened);
  });
});
