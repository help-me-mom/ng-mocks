import { Directive, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

class Missing {}
const OTHER = new InjectionToken<string>('other');
const VALUE = new InjectionToken<number>('number');

@Directive({
  selector: '[numeric]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [{ provide: VALUE, useValue: NaN }],
})
class Numeric {}

describe('ng-mocks-find-instance-token:fallback', () => {
  it('returns a callable default after a class', () => {
    const fallback = () => 'fallback';
    expect(ngMocks.findInstance(Missing, fallback)).toBe(fallback);
  });

  it('returns the fallback token without resolving it', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: OTHER,
          useFactory: () => {
            calls++;
            return 'unexpected';
          },
        },
      ],
    });
    expect(ngMocks.findInstance(Missing, OTHER)).toBe(OTHER);
    expect(calls).toBe(0);
  });

  it('does not count an inherited NaN value twice', () => {
    TestBed.configureTestingModule({ declarations: [Numeric] });
    const fixture = MockRender('<div numeric><span></span></div>');
    const child = ngMocks.find(fixture, 'span');
    expect(child.providerTokens).not.toContain(VALUE);
    expect(ngMocks.get(child, VALUE, null)).toBeNull();
    expect(ngMocks.findInstance(child, VALUE, null)).toBeNull();
    expect(ngMocks.findInstances(fixture, VALUE).length).toBe(1);
  });

  it('counts two independent registrations of NaN', () => {
    TestBed.configureTestingModule({ declarations: [Numeric] });
    const fixture = MockRender(
      '<div numeric><span numeric></span></div>',
    );
    expect(ngMocks.findInstances(fixture, VALUE).length).toBe(2);
  });
});
