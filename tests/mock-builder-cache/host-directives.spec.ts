import {
  Component,
  Directive,
  forwardRef,
  Input,
  reflectComponentType,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class FirstDirective {
  @Input() public value?: string;
}

@Directive({ standalone: true })
class SecondDirective {
  @Input() public value?: string;
}

describe('MockBuilder:cached host directives', () => {
  it('resolves a forwarded host directive once during a shallow build', () => {
    let reads = 0;
    @Component({
      selector: 'cache-forwarded-host',
      standalone: true,
      template: '',
      hostDirectives: [
        {
          directive: forwardRef(() => {
            reads += 1;
            return FirstDirective;
          }),
          inputs: ['value: exposed'],
        },
      ],
    })
    class ForwardedHostComponent {}

    // Let Angular compile the host before counting builder reads.
    reflectComponentType(ForwardedHostComponent);
    reads = 0;
    const metadata = MockBuilder()
      .mock(ForwardedHostComponent, { shallow: true })
      .build();
    expect(reads).toBe(1);

    TestBed.configureTestingModule(metadata);
    const fixture = MockRender(
      '<cache-forwarded-host exposed="bound"></cache-forwarded-host>',
    );
    const host = ngMocks.findInstance(fixture, FirstDirective);
    expect(isMockOf(host, FirstDirective)).toBe(true);
    expect(host.value).toBe('bound');
  });

  it('binds the current host directive after a forwarded target changes', async () => {
    let current = FirstDirective;
    @Component({
      selector: 'cache-host',
      standalone: true,
      template: '',
      hostDirectives: [
        {
          directive: forwardRef(() => current),
          inputs: ['value: exposed'],
        },
      ],
    })
    class TargetComponent {}

    const builder = MockBuilder().mock(TargetComponent, {
      shallow: true,
    });
    builder.build();
    current = SecondDirective;
    await builder;

    const fixture = MockRender(
      '<cache-host exposed="bound"></cache-host>',
    );
    expect(
      ngMocks.findInstance(fixture, FirstDirective, undefined),
    ).toBeUndefined();
    const host = ngMocks.findInstance(fixture, SecondDirective);
    expect(isMockOf(host, SecondDirective)).toBe(true);
    expect(host.value).toBe('bound');
  });
});
