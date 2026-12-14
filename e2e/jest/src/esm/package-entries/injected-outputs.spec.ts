import {
  Component,
  Directive,
  EventEmitter,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockDirective, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Directive({ selector: '[targetEvents]', standalone: false })
class Events {
  @Output() public readonly opened = new EventEmitter<string>();
  @Output() public readonly closed = new EventEmitter<string>();
}

@Component({
  standalone: false,
  template: '<span targetEvents></span><span targetEvents></span>',
})
class Host {}

describe('package entries:injected outputs', () => {
  it('replays only the explicitly redirected output from a CommonJS mock', () => {
    // A provider can retain its original class after the declaration cache resets.
    const provider = commonJs.MockDirective(Events);
    ngMocks.reset();
    TestBed.configureTestingModule({
      declarations: [Host, MockDirective(Events)],
      providers: [{ provide: Events, useClass: provider }],
    });
    const seed = TestBed.inject(Events);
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
