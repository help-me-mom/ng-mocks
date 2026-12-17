import { Directive, forwardRef, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

const theme = new InjectionToken<string>('theme');
const other = new InjectionToken<string>('other');
let calls = 0;

@Directive({
  standalone: true,
  providers: [
    { provide: other, useValue: 'dark' },
    {
      provide: theme,
      useExisting: forwardRef(() => {
        calls += 1;
        return 'source';
      }),
    },
  ],
})
class AliasDirective {}

@Directive({
  standalone: true,
  selector: '[childAlias]',
  hostDirectives: [AliasDirective],
})
class ChildDirective {}

@Directive({
  standalone: true,
  selector: '[parentAlias]',
  providers: [
    { provide: 'source', useValue: 'dark' },
    { provide: theme, useExisting: 'source' },
  ],
})
class ParentDirective {}

describe('ng-mocks-find-instance-token:host directives', () => {
  it('keeps a forwarded host alias inherited when a local token has the same value', () => {
    TestBed.configureTestingModule({
      imports: [ParentDirective, ChildDirective],
    });
    const fixture = MockRender(
      '<div parentAlias><span childAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(theme)).toBe('dark');
    const resolved = calls;

    // This equal local value does not supply the alias on the host directive.
    expect(child.injector.get(other)).toBe('dark');
    expect(ngMocks.get(child, theme, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, theme)).toEqual([]);
    expect(ngMocks.findInstances(fixture, theme)).toEqual(['dark']);
    expect(ngMocks.get(child, other)).toBe('dark');
    expect(calls).toBe(resolved);
  });
});
