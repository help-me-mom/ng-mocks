import { Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({ selector: '[score]', ['standalone' as never]: false })
class ScoreDirective {
  @Input() public score = 0;
}

/**
 * A failed numeric conversion produces NaN, which is unequal to itself.
 * Check that reveal locates that input without also selecting a valid score.
 */
describe('ng-mocks-reveal:numeric input', () => {
  it('finds an invalid numeric value without matching a valid score', () => {
    TestBed.configureTestingModule({
      declarations: [ScoreDirective],
    });
    const fixture = MockRender(
      '<ng-template [score]="bad"></ng-template><ng-template [score]="0"></ng-template>',
      {
        bad: Number('unknown'),
      },
    );
    const invalid = ngMocks.reveal(fixture, ScoreDirective);
    expect(ngMocks.input(invalid, 'score')).toBeNaN();

    expect(ngMocks.revealAll(fixture, ['score', NaN])).toEqual([
      invalid,
    ]);
    expect(
      ngMocks.findTemplateRefs(fixture, ['score', NaN]).length,
    ).toBe(1);
    expect(ngMocks.revealAll(fixture, ['score', -0]).length).toBe(1);
  });
});
