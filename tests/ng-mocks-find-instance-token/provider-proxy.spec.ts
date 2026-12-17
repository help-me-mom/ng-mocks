import { Directive, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

class Service {}
const VALUE = new InjectionToken<object>('value');

const local = new Service();
const recipe = new Proxy(
  { provide: VALUE, useValue: local },
  {
    getOwnPropertyDescriptor: (target, key) =>
      key === 'provide'
        ? undefined
        : Object.getOwnPropertyDescriptor(target, key),
  },
);
@Directive({
  selector: '[proxyValue]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [recipe],
})
class ProxyValue {}

describe('ng-mocks-find-instance-token:provider proxy', () => {
  // Angular 9–11 also compile with View Engine, which requires a visible descriptor for the provider key.
  if (!(ProxyValue as typeof ProxyValue & { ɵdir?: unknown }).ɵdir) {
    it('needs Ivy directive metadata', () => {
      expect('ɵdir' in ProxyValue).toBe(false);
    });

    return;
  }

  it('keeps the parent lazy when a proxy hides the local provider key', () => {
    let calls = 0;
    @Directive({
      selector: '[lazyParent]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return {};
          },
        },
      ],
    })
    class LazyParent {}

    TestBed.configureTestingModule({
      declarations: [LazyParent, ProxyValue],
    });
    const fixture = MockRender(
      '<div lazyParent><span proxyValue></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');

    expect(ngMocks.get(child, VALUE)).toBe(local);
    expect(ngMocks.findInstances(child, VALUE)).toEqual([local]);
    expect(calls).toBe(0);
  });
});
