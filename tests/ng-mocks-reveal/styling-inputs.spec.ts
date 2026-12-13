import { Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[styling]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class StylingDirective {
  @Input('class') public classes = '';
  @Input('style') public styles = '';
}

describe('ng-mocks-reveal:styling inputs', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [StylingDirective],
    });
  });

  it('finds the class and style inputs that Angular sets from static attributes', () => {
    const fixture = MockRender(
      '<div styling class="header" style="color: red"></div><div styling></div>',
    );
    const node = ngMocks.reveal(fixture, StylingDirective);
    const styling = node.injector.get(StylingDirective);
    expect(styling.classes).toBe('header');
    // Angular can normalize the spaces and semicolon in the style string.
    expect(styling.styles).toContain('red');

    expect(ngMocks.revealAll(fixture, ['class'])).toEqual([node]);
    expect(ngMocks.revealAll(fixture, ['style'])).toEqual([node]);
    expect(
      ngMocks.revealAll(fixture, ['class', styling.classes]),
    ).toEqual([node]);
    expect(
      ngMocks.revealAll(fixture, ['style', styling.styles]),
    ).toEqual([node]);
  });

  it('finds a class input when the host also supplies a static class', () => {
    TestBed.overrideDirective(StylingDirective, {
      set: { host: { class: 'fixed' } },
    });
    const fixture = MockRender(
      '<div styling [class]="classes"></div><div styling></div>',
      { classes: 'header' },
    );
    const node = ngMocks.reveal(fixture, StylingDirective);
    const styling = node.injector.get(StylingDirective);

    expect(styling.classes).toContain('header');
    expect(
      ngMocks.revealAll(fixture, ['class', styling.classes]),
    ).toEqual([node]);
    expect(ngMocks.revealAll(fixture, ['class'])).toEqual([node]);
  });

  it('distinguishes class and style inputs from individual CSS bindings', () => {
    const fixture = MockRender(
      `
        <div styling [class]="classes" [style]="styles"></div>
        <div styling [class.header]="true" [style.color]="color"></div>
      `,
      { classes: 'header', styles: 'color: red', color: 'red' },
    );
    const [bound, individual] = ngMocks.revealAll(
      fixture,
      StylingDirective,
    );
    const styling = bound.injector.get(StylingDirective);
    expect(styling.classes).toBe('header');
    expect(styling.styles).toContain('red');
    // Individual CSS bindings leave both directive inputs at their defaults.
    expect(individual.injector.get(StylingDirective).classes).toBe(
      '',
    );
    expect(individual.injector.get(StylingDirective).styles).toBe('');

    expect(ngMocks.revealAll(fixture, ['class'])).toEqual([bound]);
    expect(ngMocks.revealAll(fixture, ['style'])).toEqual([bound]);
    expect(
      ngMocks.revealAll(fixture, ['class', styling.classes]),
    ).toEqual([bound]);
    expect(
      ngMocks.revealAll(fixture, ['style', styling.styles]),
    ).toEqual([bound]);
  });
});
