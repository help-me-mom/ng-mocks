import { Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[editor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class EditorDirective {
  @Input('change') public policy = 'default';
}

/**
 * An event listener can share its name with a directive input.
 * Check distinct values on both engines and the equal-default case
 * where View Engine preserves the extra binding information.
 */
describe('ng-mocks-reveal:listener inputs', () => {
  it('distinguishes a bound value from a listener beside a default value', () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
    });
    const fixture = MockRender(
      `
        <input editor (change)="record()" />
        <input editor [change]="mode" />
        <input editor [change]="mode" (change)="record()" />
      `,
      { record: () => undefined, mode: 'updated' },
    );
    const inputs = ngMocks.findAll(fixture, 'input');
    expect(inputs.length).toBe(3);
    expect(ngMocks.get(inputs[0], EditorDirective).policy).toBe(
      'default',
    );
    expect(ngMocks.revealAll(fixture, ['change', 'updated'])).toEqual(
      [inputs[1], inputs[2]],
    );
  });

  // Only View Engine distinguishes a listener from a binding set to its default.
  // @see https://github.com/help-me-mom/ng-mocks/issues/15943
  if (
    !(EditorDirective as typeof EditorDirective & { ɵdir?: object })
      .ɵdir
  ) {
    it('matches the bound input even when a DOM listener has the same name', () => {
      TestBed.configureTestingModule({
        declarations: [EditorDirective],
      });
      const fixture = MockRender(
        `
        <input editor (change)="record()" />
        <input editor [change]="mode" />
        <input editor [change]="mode" (change)="record()" />
      `,
        { record: () => undefined, mode: 'default' },
      );
      const inputs = ngMocks.findAll(fixture, 'input');
      expect(inputs.length).toBe(3);
      expect(
        ngMocks.revealAll(fixture, ['change', 'default']),
      ).toEqual([inputs[1], inputs[2]]);
    });
  }
});
