import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({ selector: '[hosted]', standalone: true })
class HostDirective {
  @Input() public original = '';
  @Output() public originalChange = new EventEmitter<string>();
}

@Directive({
  selector: '[owner]',
  standalone: true,
  hostDirectives: [
    {
      directive: HostDirective,
      inputs: ['original: exposed'],
      outputs: ['originalChange: exposedChange'],
    },
  ],
})
class OwnerDirective {}

describe('ng-mocks-input:direct host', () => {
  it('uses only the direct bindings when Angular skips the host registration', () => {
    TestBed.configureTestingModule({
      imports: [OwnerDirective, HostDirective],
    });
    const fixture = MockRender(
      '<div owner hosted original="direct"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective);

    expect(host.original).toBe('direct');
    expect(ngMocks.input(el, 'original')).toBe('direct');
    expect(ngMocks.output(el, 'originalChange')).toBe(
      host.originalChange,
    );
    expect(ngMocks.input(el, 'exposed', undefined)).toBeUndefined();
    expect(
      ngMocks.output(el, 'exposedChange', undefined),
    ).toBeUndefined();
  });
});
