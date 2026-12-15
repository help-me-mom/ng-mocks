import { Component, Directive, InjectionToken } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const MISSING = new InjectionToken<string>('missing');
const CALLBACK = new InjectionToken<() => string>('callback');
const THEME = new InjectionToken<string>('theme');

@Directive({
  providers: [
    { provide: 'theme', useValue: 'dark' },
    { provide: THEME, useValue: 'dark' },
  ],
  selector: '[themeProvider]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ThemeDirective {}

describe('ng-mocks-find-instance-token:local values', () => {
  beforeEach(() => MockBuilder(ThemeDirective));

  it('distinguishes nested equal string providers', () => {
    const fixture = MockRender(
      '<div themeProvider><span themeProvider></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.providerTokens).toContain('theme');
    expect(ngMocks.get<string, null>(child, 'theme', null)).toBe(
      'dark',
    );
    expect(
      ngMocks.findInstance<string, null>(child, 'theme', null),
    ).toBe('dark');
    expect(ngMocks.findInstances<string>(fixture, 'theme')).toEqual([
      'dark',
      'dark',
    ]);
  });

  it('distinguishes nested equal injection token providers', () => {
    const fixture = MockRender(
      '<div themeProvider><span themeProvider></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.providerTokens).toContain(THEME);
    expect(ngMocks.get(child, THEME, null)).toBe('dark');
    expect(ngMocks.findInstance(child, THEME, null)).toBe('dark');
    expect(ngMocks.findInstances(fixture, THEME)).toEqual([
      'dark',
      'dark',
    ]);
  });

  it('omits an inherited token from child results', () => {
    const fixture = MockRender(
      '<div themeProvider><span></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.providerTokens).not.toContain(THEME);
    expect(ngMocks.findInstance(child, THEME, null)).toBeNull();
    expect(ngMocks.findInstances(fixture, THEME)).toEqual(['dark']);
  });

  it('counts an ng-container provider once across its children', () => {
    const fixture = MockRender(
      '<ng-container themeProvider><span></span><i></i></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    // Both elements inherit the token from the same structural parent.
    expect(child.injector.get(THEME)).toBe('dark');
    expect(child.providerTokens).not.toContain(THEME);
    expect(ngMocks.findInstances(fixture, THEME)).toEqual(['dark']);
    expect(ngMocks.findInstances(child, THEME)).toEqual(['dark']);
  });

  it('counts an equal string token on a container and a child separately', () => {
    const fixture = MockRender(
      '<ng-container themeProvider><span themeProvider></span><i></i></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.providerTokens).toContain('theme');
    expect(ngMocks.findInstances<string>(fixture, 'theme')).toEqual([
      'dark',
      'dark',
    ]);
  });

  it('accepts a function fallback for a missing token', () => {
    const callback = () => 'fallback';
    expect(ngMocks.findInstance(CALLBACK, callback)).toBe(callback);
  });
});

@Component({
  providers: [{ provide: 'theme', useValue: 'dark' }],
  selector: 'target-ng-mocks-string-token',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {}

describe('ng-mocks-find-instance-token:string', () => {
  beforeEach(() => MockBuilder(TargetComponent));

  it('names the missing string token in a node lookup', () => {
    const fixture = MockRender(TargetComponent);
    expect(() =>
      ngMocks.get<string>(fixture.point, 'theme key'),
    ).toThrow(
      new Error('Cannot find "theme key" instance via ngMocks.get'),
    );
    expect(() => ngMocks.get<string>(fixture.point, '')).toThrow(
      new Error('Cannot find "" instance via ngMocks.get'),
    );
  });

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
