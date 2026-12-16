import {
  Component,
  Directive,
  forwardRef,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

class Service {}
const VALUE = new InjectionToken<Service>('value');

@Component({
  selector: 'view-alias',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  viewProviders: [{ provide: VALUE, useExisting: Service }],
})
class AliasComponent {}

describe('ng-mocks-find-instance-token:view-providers', () => {
  // Angular 9–11 also run View Engine. Only Ivy checks view providers
  // before the regular providers of every directive on the host.
  if (
    !(AliasComponent as typeof AliasComponent & { ɵcmp?: unknown })
      .ɵcmp
  ) {
    it('needs Ivy component metadata', () => {
      expect('ɵcmp' in AliasComponent).toBe(false);
    });

    return;
  }

  describe('projected content', () => {
    const shared = new Service();
    const privateValue = new Service();
    let calls = 0;

    @Component({
      selector: 'projection-host',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '<ng-content></ng-content>',
      providers: [
        { provide: Service, useValue: shared },
        { provide: VALUE, useExisting: Service },
      ],
      viewProviders: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return privateValue;
          },
        },
        { provide: Service, useExisting: VALUE },
      ],
    })
    class ProjectionHost {}

    @Directive({
      selector: '[projectedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: VALUE, useExisting: Service }],
    })
    class ProjectedAlias {}

    beforeEach(() => {
      calls = 0;
      TestBed.configureTestingModule({
        declarations: [ProjectionHost, ProjectedAlias],
      });
    });

    it('excludes inherited providers without creating the private view value', () => {
      const fixture = MockRender(
        '<projection-host><span></span></projection-host>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(shared);
      expect(child.injector.get(Service)).toBe(shared);
      expect(child.providerTokens).not.toContain(VALUE);

      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(
        ngMocks.findInstance(child, VALUE, undefined),
      ).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
      expect(ngMocks.get(child, Service, undefined)).toBeUndefined();
      expect(calls).toBe(0);

      // The host itself sees the private value. Projected children cannot see it.
      const host = ngMocks.find(fixture, ProjectionHost);
      expect(ngMocks.get(host, VALUE)).toBe(privateValue);
      expect(calls).toBe(1);
    });

    it('compares a projected alias with the public provider inherited from the host', () => {
      const fixture = MockRender(
        '<projection-host><span projectedAlias></span></projection-host>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(shared);
      expect(child.providerTokens).toContain(VALUE);

      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(
        ngMocks.findInstance(child, VALUE, undefined),
      ).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
      expect(calls).toBe(0);
    });

    it('keeps a projected alias that differs from the public host provider', () => {
      TestBed.overrideComponent(ProjectionHost, {
        set: {
          providers: [
            { provide: Service, useValue: shared },
            { provide: VALUE, useValue: new Service() },
          ],
        },
      });
      const fixture = MockRender(
        '<projection-host><span projectedAlias></span></projection-host>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(shared);
      expect(ngMocks.get(child, VALUE)).toBe(shared);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([shared]);
      expect(calls).toBe(0);
    });

    it('uses the declaration parent when an element wraps the projection slot', () => {
      TestBed.overrideComponent(ProjectionHost, {
        set: {
          template: '<section><ng-content></ng-content></section>',
        },
      });
      const fixture = MockRender(
        '<projection-host><span projectedAlias></span></projection-host>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(shared);
      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
      expect(calls).toBe(0);
    });
  });

  it('excludes an inherited view alias even when a host directive provides a value', () => {
    @Directive({
      selector: '[parentAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [Service, { provide: VALUE, useExisting: Service }],
    })
    class ParentAlias {}

    @Directive({
      selector: '[hostValue]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: VALUE, useValue: new Service() }],
    })
    class HostValue {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, AliasComponent, HostValue],
    });
    const fixture = MockRender(
      '<div parentAlias><view-alias hostValue></view-alias></div>',
    );
    const child = ngMocks.find(fixture, 'view-alias');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(VALUE)).toBe(inherited);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
  });

  it('keeps the parent factory lazy when a view value shadows a host directive alias', () => {
    let calls = 0;
    const instance = new Service();
    @Directive({
      selector: '[lazyParent]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return new Service();
          },
        },
      ],
    })
    class LazyParent {}

    @Component({
      selector: 'view-value',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [{ provide: VALUE, useValue: instance }],
    })
    class ValueComponent {}

    @Directive({
      selector: '[hostAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [Service, { provide: VALUE, useExisting: Service }],
    })
    class HostAlias {}

    TestBed.configureTestingModule({
      declarations: [LazyParent, ValueComponent, HostAlias],
    });
    const fixture = MockRender(
      '<div lazyParent><view-value hostAlias></view-value></div>',
    );
    const child = ngMocks.find(fixture, 'view-value');
    expect(child.injector.get(VALUE)).toBe(instance);
    expect(ngMocks.get(child, VALUE)).toBe(instance);
    expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
    expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
    expect(calls).toBe(0);
  });

  it('distinguishes a forwarded view value from a forwarded public alias', () => {
    const privateToken = new InjectionToken<Service>('private');
    const local = new Service();
    let calls = 0;
    let reads = 0;
    @Component({
      selector: 'forwarded-view',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        { provide: forwardRef(() => VALUE), useExisting: Service },
      ],
      viewProviders: [
        {
          provide: forwardRef(() => {
            reads += 1;
            return privateToken;
          }),
          useValue: local,
        },
      ],
    })
    class ForwardedViewComponent {}

    TestBed.configureTestingModule({
      declarations: [ForwardedViewComponent],
      providers: [
        Service,
        { provide: VALUE, useExisting: Service },
        {
          provide: privateToken,
          useFactory: () => {
            calls += 1;
            return new Service();
          },
        },
      ],
    });
    const fixture = MockRender('<forwarded-view></forwarded-view>');
    const child = ngMocks.find(fixture, 'forwarded-view');
    const inherited = fixture.debugElement.injector.get(VALUE);
    // Ivy registers the private value before the public alias on this host.
    expect(child.injector.get(VALUE)).toBe(inherited);
    expect(child.injector.get(privateToken)).toBe(local);
    const compiledReads = reads;
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(ngMocks.get(child, privateToken)).toBe(local);
    expect(ngMocks.findInstances(child, privateToken)).toEqual([
      local,
    ]);
    expect(reads).toBe(compiledReads);
    expect(calls).toBe(0);
  });

  it('keeps a forwarded alias to a private constructor provider local', () => {
    let calls = 0;
    @Component({
      selector: 'private-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        { provide: Service, deps: [] },
        { provide: VALUE, useExisting: forwardRef(() => Service) },
      ],
    })
    class PrivateAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [PrivateAliasComponent],
      providers: [
        {
          provide: VALUE,
          useFactory: () => {
            calls += 1;
            return new Service();
          },
        },
      ],
    });
    const fixture = MockRender('<private-alias></private-alias>');
    const child = ngMocks.find(fixture, 'private-alias');
    const instance = child.injector.get(Service);
    expect(child.injector.get(VALUE)).toBe(instance);
    expect(ngMocks.get(child, VALUE)).toBe(instance);
    expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
    expect(calls).toBe(0);
  });

  it('follows a view alias that shadows a directive on the same element', () => {
    @Directive({
      selector: '[attached]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class AttachedDirective {}

    @Component({
      selector: 'shadow-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        { provide: VALUE, useExisting: AttachedDirective },
        { provide: AttachedDirective, useExisting: Service },
      ],
    })
    class ShadowAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [AttachedDirective, ShadowAliasComponent],
      providers: [Service, { provide: VALUE, useExisting: Service }],
    });
    const fixture = MockRender(
      '<shadow-alias attached></shadow-alias>',
    );
    const child = ngMocks.find(fixture, 'shadow-alias');
    const inherited = fixture.debugElement.injector.get(VALUE);
    // Ivy searches provider slots before the attached directive.
    expect(child.injector.get(AttachedDirective)).toBe(inherited);
    expect(child.injector.get(VALUE)).toBe(inherited);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
  });
});
