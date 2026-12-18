import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class FirstDirective {
  @Input() public original = 'first';
  @Output() public changed = new EventEmitter<string>();
}

@Directive({ standalone: true })
class SecondDirective {
  @Input() public shared = 'second';
  @Output() public sharedChange = new EventEmitter<string>();
}

@Directive({
  selector: '[owner]',
  standalone: true,
  hostDirectives: [
    {
      directive: FirstDirective,
      inputs: ['original: shared'],
      outputs: ['changed: sharedChange'],
    },
    {
      directive: SecondDirective,
      inputs: ['shared'],
      outputs: ['sharedChange'],
    },
  ],
})
class OwnerDirective {}

describe('ng-mocks-input:shared host bindings', () => {
  it('keeps the host binding order when only the first host renames a binding', () => {
    TestBed.configureTestingModule({ imports: [OwnerDirective] });
    const fixture = MockRender('<div owner></div>');
    const element = ngMocks.find(fixture, OwnerDirective);
    const first = ngMocks.get(element, FirstDirective);
    expect(ngMocks.input(element, 'shared')).toBe('first');
    expect(ngMocks.output(element, 'sharedChange')).toBe(
      first.changed,
    );
  });
});
