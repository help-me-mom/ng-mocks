import {
  Directive,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[hosted]',
  standalone: true,
})
class HostDirective {
  @Input('original') public value = 'default';
  @Output('originalChange') public changed =
    new EventEmitter<string>();
}

@Directive({
  hostDirectives: [
    {
      directive: HostDirective,
      inputs: ['original: exposed'],
      outputs: ['originalChange: exposedChange'],
    },
  ],
  selector: '[owner]',
  standalone: true,
})
class OwnerDirective {}

@Directive({
  selector: '[derivedOwner]',
  standalone: true,
})
class DerivedDirective extends OwnerDirective {}

describe('ng-mocks-input:host-directives', () => {
  beforeEach(() => MockBuilder([OwnerDirective, HostDirective]));

  it('reads the public name of an exposed input', () => {
    const fixture = MockRender(
      '<div owner [exposed]="value"></div>',
      { value: 'initial' },
    );
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.get(el, HostDirective).value).toBe('initial');
    expect(ngMocks.input(el, 'exposed')).toBe('initial');
  });

  it('reads the public name of an exposed output', () => {
    const fixture = MockRender('<div owner></div>');
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.output(el, 'exposedChange')).toBe(
      ngMocks.get(el, HostDirective).changed,
    );
  });
});

describe('ng-mocks-input:inherited-host-directives', () => {
  beforeEach(() => MockBuilder([DerivedDirective, HostDirective]));

  it('resolves inherited public input and output names on the host', () => {
    const fixture = MockRender(
      '<div derivedOwner [exposed]="value"></div>',
      { value: 'inherited' },
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective);
    expect(host.value).toBe('inherited');
    expect(ngMocks.input(el, 'exposed')).toBe('inherited');
    expect(ngMocks.output(el, 'exposedChange')).toBe(host.changed);
  });
});
