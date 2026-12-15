import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button.action:not([disabled]),a[link],.route',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

describe('ng-mocks-reveal:compound selectors', () => {
  beforeEach(() => MockBuilder(TargetDirective));

  it('omits a selector excluded by a static attribute', () => {
    const fixture = MockRender(
      '<button class="action route" disabled>skip</button><button class="action">save</button>',
    );
    expect(ngMocks.reveal(fixture, 'button')).toBe(
      ngMocks.findAll(fixture, 'button')[1],
    );
    expect(ngMocks.revealAll(fixture, ['disabled'])).toEqual([]);
  });

  it('distinguishes elements matched by different selector alternatives', () => {
    const fixture = MockRender(
      '<a link>home</a><button class="action">save</button><span class="route"></span>',
    );
    const button = ngMocks.find(fixture, 'button');
    const link = ngMocks.find(fixture, 'a');
    const route = ngMocks.find(fixture, 'span');

    expect(ngMocks.reveal(fixture, 'button')).toBe(button);
    expect(ngMocks.revealAll(fixture, ['link'])).toEqual([link]);
    expect(ngMocks.revealAll(fixture, '.route')).toEqual([route]);
    expect(ngMocks.revealAll(fixture, TargetDirective)).toEqual([
      link,
      button,
      route,
    ]);
  });

  it('still finds an exact class selector', () => {
    MockRender('<span class="route"></span>');
    expect(ngMocks.reveal('.route')).toBe(
      ngMocks.reveal(TargetDirective),
    );
  });

  it('ignores a class added after Angular matched the directive', () => {
    const fixture = MockRender(
      '<a link [class.route]="true"></a><span class="route"></span>',
    );

    expect(ngMocks.findAll(fixture, '.route').length).toBe(2);
    expect(ngMocks.revealAll(fixture, '.route')).toEqual([
      ngMocks.find(fixture, 'span'),
    ]);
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

@Directive({
  selector: 'input[type="radio"],.choice',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChoiceDirective {}

describe('ng-mocks-reveal:selector values', () => {
  beforeEach(() => MockBuilder(ChoiceDirective));

  it('keeps a bound DOM type separate from a static selector value', () => {
    const fixture = MockRender(
      `<input class="choice" [type]="'radio'"><input type="radio">`,
    );
    const inputs = ngMocks.findAll(fixture, 'input');
    expect(ngMocks.revealAll(fixture, 'input')).toEqual([inputs[1]]);
    expect(ngMocks.revealAll(fixture, '.choice')).toEqual([
      inputs[0],
    ]);
  });

  it('matches the static attribute value of the selected alternative', () => {
    const fixture = MockRender(
      '<input class="choice" type="text"><input type="radio">',
    );
    expect(ngMocks.revealAll(fixture, 'input')).toEqual([
      ngMocks.find(fixture, 'input[type=radio]'),
    ]);
  });
});
