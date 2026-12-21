import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button:not([title="Close (Esc)"]),a[link]',
  ['standalone' as never]: false,
})
class TargetDirective {}

/**
 * Parentheses inside an excluded attribute value can end a selector too early.
 * Verify that reveal returns only the alternative that matches the element.
 */
describe('ng-mocks-reveal:selector exclusions', () => {
  beforeEach(() => MockBuilder(TargetDirective));

  it('matches only the active alternative when the excluded value contains parentheses', () => {
    const fixture = MockRender('<button>Save</button>');

    expect(ngMocks.reveal(fixture, 'button')).toBe(
      ngMocks.find(fixture, 'button'),
    );
    expect(ngMocks.revealAll(fixture, ['link'])).toEqual([]);
  });
});
