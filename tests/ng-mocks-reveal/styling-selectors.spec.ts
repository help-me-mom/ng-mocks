import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'input[style],.choice',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChoiceDirective {}

@Directive({
  selector: 'input[style]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class StyleDirective {}

describe('ng-mocks-reveal:styling selectors', () => {
  it('matches only the selector alternatives that Angular applied', () => {
    TestBed.configureTestingModule({
      declarations: [ChoiceDirective, StyleDirective],
    });
    const fixture = MockRender(
      '<input class="choice" style="color: red">',
    );
    const input = ngMocks.find(fixture, 'input');
    expect(input.injector.get(ChoiceDirective)).toBeDefined();
    expect(ngMocks.revealAll(fixture, '.choice')).toEqual([input]);

    // The single selector provides an independent check of Angular's match.
    const styled = ngMocks.findAll(fixture, StyleDirective);
    expect(ngMocks.revealAll(fixture, 'input')).toEqual(styled);
    expect(ngMocks.revealAll(fixture, ['style'])).toEqual(styled);
  });
});
