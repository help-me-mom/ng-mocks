import { Directive, EventEmitter, Output } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'input[readonly], button[tabindex], [cancel]',
  ['standalone' as never]: false,
})
class ActionDirective {}

@Directive({
  selector: '[opened], [closed]',
  ['standalone' as never]: false,
})
class PanelDirective {
  @Output() public opened = new EventEmitter<void>();
}

/**
 * Angular can store a bound property under its native name.
 * Reveal it by its template spelling and distinguish an active output
 * from an unused selector alternative.
 */
describe('ng-mocks-reveal:bound selectors', () => {
  beforeEach(() => MockBuilder(ActionDirective).keep(PanelDirective));

  it('recognizes the template spelling of a native property', () => {
    const fixture = MockRender(
      '<input [readonly]="true" /><button [tabindex]="0"></button><button cancel></button>',
    );
    const cancelled = ngMocks.revealAll(fixture, ['cancel']);
    expect(cancelled.length).toBe(1);
    expect(cancelled[0] === ngMocks.find(fixture, '[cancel]')).toBe(
      true,
    );
    expect(ngMocks.revealAll(fixture, ['readonly']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['tabindex']).length).toBe(1);
  });

  it('distinguishes a template output from an unused alternative', () => {
    let count = 0;
    const fixture = MockRender(
      '<ng-template (opened)="open()"></ng-template>',
      {
        open: () => {
          count += 1;
        },
      },
    );
    expect(ngMocks.revealAll(fixture, ['opened']).length).toBe(1);
    expect(ngMocks.revealAll(fixture, ['closed']).length).toBe(0);
    ngMocks.findInstance(fixture, PanelDirective).opened.emit();
    expect(count).toBe(1);
  });
});
