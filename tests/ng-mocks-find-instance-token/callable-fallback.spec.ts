import { Directive } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[submitAction]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SubmitDirective {}

/**
 * A function supplied after a string token could be parsed as a lookup argument.
 * With an explicit fixture, return the original fallback when the token is absent.
 */
describe('ng-mocks-find-instance-token:callable fallback', () => {
  beforeEach(() => MockBuilder(SubmitDirective));

  it('returns a callable fallback with an explicit fixture and a string token', () => {
    const fixture = MockRender('<button submitAction></button>');
    const fallback = () => 'fallback';
    expect(
      ngMocks.findInstance<() => string, () => string>(
        fixture,
        'onSubmit',
        fallback,
      ),
    ).toBe(fallback);
  });

  it('uses the second argument as a class when the first is a CSS selector', () => {
    const fixture = MockRender('<button submitAction></button>');
    const submit = ngMocks.findInstance('button', SubmitDirective);
    expect(submit).toBe(
      ngMocks.findInstance(fixture, SubmitDirective),
    );
  });
});
