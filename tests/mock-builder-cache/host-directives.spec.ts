import {
  Component,
  Directive,
  forwardRef,
  Input,
} from '@angular/core';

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
