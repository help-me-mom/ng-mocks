import { Component, InjectionToken } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const MISSING = new InjectionToken<string>('missing');

@Component({
  providers: [{ provide: 'theme', useValue: 'dark' }],
  selector: 'target-ng-mocks-string-token',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {}

describe('ng-mocks-find-instance-token:string', () => {
  beforeEach(() => MockBuilder(TargetComponent));

  it('finds a string token on the specified element', () => {
    const fixture = MockRender(TargetComponent);
    expect(ngMocks.get<string>(fixture.point, 'theme')).toBe('dark');
    expect(ngMocks.findInstance<string>(fixture.point, 'theme')).toBe(
      'dark',
    );
  });

  it('finds all values of a string token within a fixture', () => {
    const fixture = MockRender(TargetComponent);
    expect(ngMocks.findInstances<string>(fixture, 'theme')).toEqual([
      'dark',
    ]);
  });

  it('keeps equal string token values from separate sibling providers', () => {
    const fixture = MockRender(`
      <target-ng-mocks-string-token></target-ng-mocks-string-token>
      <target-ng-mocks-string-token></target-ng-mocks-string-token>
    `);
    expect(ngMocks.findInstances<string>(fixture, 'theme')).toEqual([
      'dark',
      'dark',
    ]);
  });

  it('still accepts a string fallback for a missing token', () => {
    MockRender(TargetComponent);
    expect(ngMocks.findInstance(MISSING, 'fallback')).toBe(
      'fallback',
    );
  });

  it('treats two strings as a token and a fallback', () => {
    MockRender(TargetComponent);
    expect(ngMocks.findInstance('theme', 'light')).toBe('dark');
    expect(ngMocks.findInstance('missing', 'light')).toBe('light');
  });

  it('accepts a CSS selector and string token with an explicit fallback', () => {
    MockRender(TargetComponent);
    expect(
      ngMocks.findInstance(
        'target-ng-mocks-string-token',
        'theme',
        'light',
      ),
    ).toBe('dark');
  });

  it('scopes a plural string lookup by CSS without a fallback', () => {
    MockRender(TargetComponent);
    expect(
      ngMocks.findInstances<string>(
        'target-ng-mocks-string-token',
        'theme',
      ),
    ).toEqual(['dark']);
  });
});
