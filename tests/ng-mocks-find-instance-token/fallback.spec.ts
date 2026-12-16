import { Directive, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

class Missing {}
const EMPTY = new InjectionToken<string | undefined>('empty');
const OTHER = new InjectionToken<string>('other');
const VALUE = new InjectionToken<number>('number');

@Directive({
  selector: '[emptyProvider]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [
    { provide: EMPTY, useValue: undefined },
    { provide: 'empty', useFactory: () => undefined },
  ],
})
class EmptyProvider {}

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

  it('finds an undefined module value once at the fixture root', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: EMPTY, useValue: undefined }],
    });
    const fixture = MockRender('<span></span>');
    expect(
      fixture.debugElement.injector.get(EMPTY, 'missing'),
    ).toBeUndefined();
    expect(ngMocks.get(EMPTY)).toBeUndefined();
    expect(
      ngMocks.findInstance(fixture, EMPTY, 'missing'),
    ).toBeUndefined();
    expect(ngMocks.findInstances(fixture, EMPTY)).toEqual([
      undefined,
    ]);
    expect(
      ngMocks.findInstances(ngMocks.find(fixture, 'span'), EMPTY),
    ).toEqual([]);
  });

  it('preserves an explicitly provided undefined value on an element', () => {
    TestBed.configureTestingModule({ declarations: [EmptyProvider] });
    const fixture = MockRender('<div emptyProvider></div>');
    const element = ngMocks.find(fixture, 'div');
    expect(element.injector.get(EMPTY, 'missing')).toBeUndefined();
    expect(ngMocks.get(element, EMPTY, 'missing')).toBeUndefined();
    expect(
      ngMocks.findInstance(element, EMPTY, 'missing'),
    ).toBeUndefined();
    expect(ngMocks.findInstances(fixture, EMPTY)).toEqual([
      undefined,
    ]);
  });

  it('preserves undefined from a local string token factory', () => {
    TestBed.configureTestingModule({ declarations: [EmptyProvider] });
    const fixture = MockRender('<div emptyProvider></div>');
    const element = ngMocks.find(fixture, 'div');
    expect(element.injector.get('empty', 'missing')).toBeUndefined();
    expect(
      ngMocks.get<undefined, string>(element, 'empty', 'missing'),
    ).toBeUndefined();
    expect(
      ngMocks.findInstance<undefined, string>(
        element,
        'empty',
        'missing',
      ),
    ).toBeUndefined();
    expect(
      ngMocks.findInstances<undefined>(fixture, 'empty'),
    ).toEqual([undefined]);
  });

  it('omits inherited and absent undefined values from element lookups', () => {
    TestBed.configureTestingModule({ declarations: [EmptyProvider] });
    const fixture = MockRender(
      '<div emptyProvider><span></span></div><i></i>',
    );
    const child = ngMocks.find(fixture, 'span');
    const sibling = ngMocks.find(fixture, 'i');
    expect(child.injector.get(EMPTY, 'missing')).toBeUndefined();
    expect(child.providerTokens).not.toContain(EMPTY);
    expect(ngMocks.get(child, EMPTY, 'missing')).toBe('missing');
    expect(ngMocks.findInstances(child, EMPTY)).toEqual([]);
    expect(sibling.injector.get(EMPTY, 'missing')).toBe('missing');
    expect(ngMocks.findInstance(sibling, EMPTY, 'missing')).toBe(
      'missing',
    );
    expect(ngMocks.findInstances(sibling, EMPTY)).toEqual([]);
  });

  it('counts an object aliased by a child and its container once', () => {
    const token = new InjectionToken<object>('alias');
    class Service {}
    @Directive({
      selector: '[containerAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [Service, { provide: token, useExisting: Service }],
    })
    class ContainerAlias {}

    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: token, useExisting: Service }],
    })
    class ChildAlias {}

    TestBed.configureTestingModule({
      declarations: [ContainerAlias, ChildAlias],
    });
    const fixture = MockRender(
      '<ng-container containerAlias><span childAlias></span></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(token);
    expect(ngMocks.findInstances(fixture, token)).toEqual([instance]);
    expect(ngMocks.findInstances(child, token)).toEqual([instance]);
  });

  it('keeps the child alias when a provider outside the searched container fails', () => {
    class Service {}
    const token = new InjectionToken<object>('alias');
    let calls = 0;
    @Directive({
      selector: '[failingAncestor]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        Service,
        {
          provide: token,
          useFactory: () => {
            calls += 1;
            throw new Error('ancestor factory failed');
          },
        },
      ],
    })
    class FailingAncestor {}

    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: token, useExisting: Service }],
    })
    class ChildAlias {}

    TestBed.configureTestingModule({
      declarations: [FailingAncestor, ChildAlias],
    });
    const fixture = MockRender(
      '<div failingAncestor><ng-container #group><span childAlias></span></ng-container></div>',
    );
    const parent = ngMocks.find(fixture, 'div');
    const group = ngMocks.reveal(fixture, '#group');
    const child = ngMocks.find(fixture, 'span');
    const service = parent.injector.get(Service);
    expect(parent.providerTokens).toContain(token);
    expect(group.providerTokens).not.toContain(token);
    expect(child.injector.get(token)).toBe(service);
    expect(calls).toBe(0);

    // The parent token is only a comparison. The container has no registration to collect.
    const instances = ngMocks.findInstances(child, token);
    expect(instances.length).toBe(1);
    expect(instances[0]).toBe(service);
    expect(calls).toBe(1);
  });

  it('propagates the first container error when collecting both registrations', () => {
    const token = new InjectionToken<object>('failing container');
    let calls = 0;
    const failure = new Error('container factory failed');
    @Directive({
      selector: '[failingContainer]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: token,
          useFactory: () => {
            calls += 1;
            throw failure;
          },
        },
      ],
    })
    class FailingContainer {}

    @Directive({
      selector: '[localValue]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: token, useValue: {} }],
    })
    class LocalValue {}

    TestBed.configureTestingModule({
      declarations: [FailingContainer, LocalValue],
    });
    const fixture = MockRender(
      '<ng-container failingContainer><span localValue></span></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(() => ngMocks.findInstances(child, token)).toThrow(
      failure,
    );
    expect(calls).toBe(1);
  });

  it('leaves a container provider lazy when the child supplies its own object', () => {
    const token = new InjectionToken<object>('local object');
    let calls = 0;
    @Directive({
      selector: '[containerProvider]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: token,
          useFactory: () => {
            calls += 1;
            return {};
          },
        },
      ],
    })
    class ContainerProvider {}

    @Directive({
      selector: '[childProvider]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: token, useValue: { label: 'child' } }],
    })
    class ChildProvider {}

    TestBed.configureTestingModule({
      declarations: [ContainerProvider, ChildProvider],
    });
    const fixture = MockRender(
      '<ng-container containerProvider><span childProvider></span></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, token)).toEqual({ label: 'child' });
    expect(ngMocks.findInstance(child, token)).toBe(
      child.injector.get(token),
    );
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
