import { ResourceLoader } from '@angular/compiler';
import {
  Component,
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class HostDirective {
  @Input() public label = '';
}

@Directive({
  standalone: true,
  hostDirectives: [
    { directive: HostDirective, inputs: ['label: shared'] },
  ],
})
class BaseDirective {
  @Input('baseValue') public value = '';
  @Output('baseChange') public readonly changed =
    new EventEmitter<string>();
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15004
describe('issue-15004:inherited bindings', () => {
  it('retains the inherited aliases and hosts while the original template is pending', async () => {
    const templateUrl = 'pending-inherited-issue-15004.html';
    class PendingComponent extends BaseDirective {}
    Component({
      selector: 'pending-inherited',
      standalone: false,
      templateUrl,
      inputs: ['value: childValue'],
      outputs: ['changed: childChange'],
    })(PendingComponent);
    TestBed.configureCompiler({
      providers: [
        {
          provide: ResourceLoader,
          useValue: { get: () => Promise.resolve('original') },
        },
      ],
    });
    const mock = MockComponent(PendingComponent);
    TestBed.configureTestingModule({ declarations: [mock] });
    await TestBed.compileComponents();
    const events: string[] = [];
    const fixture = MockRender(
      '<pending-inherited baseValue="first" shared="host" (baseChange)="record($event)"></pending-inherited>' +
        '<pending-inherited childValue="second" (childChange)="record($event)"></pending-inherited>',
      { record: (value: string) => events.push(value) },
    );
    const [first, second] = ngMocks.findAll(
      fixture,
      PendingComponent,
    );
    const base = ngMocks.get(first, PendingComponent);
    const child = ngMocks.get(second, PendingComponent);
    expect(base.value).toBe('first');
    expect(child.value).toBe('second');
    expect(ngMocks.get(first, HostDirective).label).toBe('host');
    base.changed.emit('first');
    child.changed.emit('second');
    expect(events).toEqual(['first', 'second']);
  });
});
