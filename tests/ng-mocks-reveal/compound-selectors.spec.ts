import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button.action:not([disabled]),a[link],.route',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

describe('ng-mocks-reveal:compound selectors', () => {
  beforeEach(() => MockBuilder(TargetDirective));

  it('still finds an exact class selector', () => {
    MockRender('<span class="route"></span>');
    expect(ngMocks.reveal('.route')).toBe(
      ngMocks.reveal(TargetDirective),
    );
  });

  it('finds the tag of a selector with a class and an exclusion', () => {
    MockRender('<button class="action">save</button>');

    expect(ngMocks.reveal('button')).toBe(
      ngMocks.reveal(TargetDirective),
    );
  });

  it('does not expose excluded attributes as directive selectors', () => {
    MockRender('<a link>home</a>');

    expect(ngMocks.reveal(['link'])).toBe(
      ngMocks.reveal(TargetDirective),
    );
    expect(ngMocks.revealAll(['disabled'])).toEqual([]);
  });
});
