import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'button#save, [cancel], a[href="#home"]',
  ['standalone' as never]: false,
})
class ActionDirective {}

/**
 * A directive with alternative ID selectors can match several elements.
 * Reveal each element only under the ID it actually has.
 */
describe('ng-mocks-reveal:id selector', () => {
  beforeEach(() => MockBuilder(ActionDirective));

  it('reveals only the alternative that matches each element', () => {
    const fixture = MockRender(
      '<button id="save"></button><button cancel></button><a href="#home"></a>',
    );
    const save = ngMocks.find(fixture, '#save');
    expect(ngMocks.revealAll(fixture, 'button')).toEqual([save]);
    expect(ngMocks.revealAll(fixture, 'button#save')).toEqual([save]);
    expect(ngMocks.revealAll(fixture, ['id'])).toEqual([save]);
    expect(ngMocks.revealAll(fixture, ['cancel'])).toEqual([
      ngMocks.find(fixture, '[cancel]'),
    ]);
    expect(ngMocks.revealAll(fixture, ['href'])).toEqual([
      ngMocks.find(fixture, 'a'),
    ]);
  });
});
