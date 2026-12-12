import {
  Directive,
  EventEmitter,
  Input,
  Output,
  VERSION,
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

@Directive({ standalone: true })
class DecorationDirective {}

@Directive({
  hostDirectives: [
    DecorationDirective,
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

  it('returns the fallback for a missing host binding', () => {
    const fixture = MockRender('<div owner></div>');
    const el = ngMocks.find(fixture, 'div');
    expect(ngMocks.input(el, 'missing', null)).toBeNull();
  });
});

describe('ng-mocks-input:inherited-host-directives', () => {
  // Angular 15 and 16 support host directives only on their declaring class.
  const inherits = Number(VERSION.major) >= 17;

  it('matches the bindings Angular attaches to the derived owner', async () => {
    await MockBuilder([DerivedDirective, HostDirective]);
    const fixture = MockRender(
      '<div derivedOwner exposed="inherited"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    const host = ngMocks.get(el, HostDirective, null);
    expect(!!host).toBe(inherits);
    expect(ngMocks.input(el, 'exposed', null)).toBe(
      inherits ? 'inherited' : null,
    );
    expect(ngMocks.output(el, 'exposedChange', null)).toBe(
      host ? host.changed : null,
    );
  });

  it('matches the same host directive scope on a mock', async () => {
    await MockBuilder().mock(DerivedDirective);
    const fixture = MockRender(
      '<div derivedOwner exposed="mock"></div>',
    );
    const el = ngMocks.find(fixture, 'div');
    expect(!!ngMocks.get(el, HostDirective, null)).toBe(inherits);
    expect(ngMocks.input(el, 'exposed', null)).toBe(
      inherits ? 'mock' : null,
    );
  });
});
