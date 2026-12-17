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

  it('keeps a private alias inherited when its class is unset', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const recipe = {
      provide: enabled,
      useClass: undefined,
      useExisting: forwardRef(() => 'source'),
    };
    @Component({
      selector: 'unset-class-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [recipe],
    })
    class UnsetClassAlias {}

    TestBed.configureTestingModule({
      declarations: [UnsetClassAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<unset-class-alias></unset-class-alias>',
    );
    const host = ngMocks.find(fixture, UnsetClassAlias);
    expect(host.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(host, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
  });

  it('keeps a private alias inherited beside an equal local value', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    @Component({
      selector: 'private-alias-value',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        { provide: enabled, useExisting: forwardRef(() => 'source') },
        { provide: other, useValue: false },
      ],
    })
    class PrivateAliasValue {}

    TestBed.configureTestingModule({
      declarations: [PrivateAliasValue],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<private-alias-value></private-alias-value>',
    );
    const host = ngMocks.find(fixture, PrivateAliasValue);

    expect(ngMocks.get(host, enabled, undefined)).toBeUndefined();
    expect(ngMocks.get(host, other)).toBe(false);
    expect(ngMocks.get(host, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
  });

  it('uses the forwarded private key registered on each host', () => {
    const first = new InjectionToken<boolean>('first');
    const second = new InjectionToken<boolean>('second');
    let current = first;
    @Component({
      selector: 'private-key',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        {
          provide: forwardRef(() => current),
          useExisting: forwardRef(() => 'source'),
        },
      ],
    })
    class PrivateKey {
      public constructor() {
        // The next host registers the same recipe under another token.
        current = second;
      }
    }

    TestBed.configureTestingModule({
      declarations: [PrivateKey],
      providers: [
        { provide: 'source', useValue: false },
        { provide: first, useExisting: 'source' },
        { provide: second, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<private-key></private-key><private-key></private-key>',
    );
    const hosts = ngMocks.findAll(fixture, PrivateKey);
    expect(hosts[0].providerTokens).toContain(first);
    expect(hosts[1].providerTokens).toContain(second);

    expect(ngMocks.get(hosts[0], first, undefined)).toBeUndefined();
    expect(ngMocks.get(hosts[1], second, undefined)).toBeUndefined();
  });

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

  it('resolves a private token getter independently of repeated public providers', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    @Component({
      selector: 'private-getter',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '<ng-content></ng-content>',
      providers: [
        { provide: enabled, useValue: true },
        { provide: 'extra', useValue: 'first' },
        { provide: 'extra', useValue: 'second' },
      ],
      viewProviders: [
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
      ],
    })
    class PrivateGetterComponent {}

    TestBed.configureTestingModule({
      declarations: [PrivateGetterComponent],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<private-getter><span></span></private-getter>',
    );
    const host = ngMocks.find(fixture, PrivateGetterComponent);
    // The host sees its private alias. Projected content sees the public value.
    expect(host.injector.get(enabled)).toBe(false);
    expect(ngMocks.find(fixture, 'span').injector.get(enabled)).toBe(
      true,
    );
    const compiledReads = reads;
    expect(ngMocks.get(host, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(host, enabled)).toEqual([]);
    expect(ngMocks.get<string>(host, 'extra')).toBe('second');
    expect(reads).toBe(compiledReads);
  });

  it('distinguishes an active public factory from an unset private factory getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    class Recipe {
      public provide = enabled;
      public useExisting = 'source';
      public calls = 0;

      public get useFactory() {
        reads += 1;
        return function (this: Recipe) {
          this.calls += 1;
          return false;
        };
      }
    }
    const recipe = new Recipe();
    @Component({
      selector: 'factory-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [recipe],
      viewProviders: [
        {
          provide: other,
          get useFactory() {
            reads += 1;
            return undefined;
          },
          useExisting: 'source',
        },
      ],
    })
    class FactoryAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [FactoryAliasComponent],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
        { provide: other, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<factory-alias></factory-alias>');
    const host = ngMocks.find(fixture, FactoryAliasComponent);
    expect(host.injector.get(enabled)).toBe(false);
    expect(host.injector.get(other)).toBe(false);
    const resolved = reads;

    expect(ngMocks.get(host, enabled)).toBe(false);
    expect(ngMocks.get(host, other, undefined)).toBeUndefined();
    expect(recipe.calls).toBe(1);
    expect(reads).toBe(resolved);
  });

  it('keeps the private target when projected content resolves the same alias recipe', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let target = 'local';
    let reads = 0;
    let calls = 0;
    const shared = {
      provide: enabled,
      get useExisting() {
        reads += 1;
        return target;
      },
    };
    @Component({
      selector: 'shared-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '<ng-content></ng-content>',
      providers: [shared],
      viewProviders: [shared, { provide: 'local', useValue: false }],
    })
    class SharedAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [SharedAliasComponent],
      providers: [
        { provide: 'remote', useValue: true },
        {
          provide: enabled,
          useFactory: () => {
            calls += 1;
            return false;
          },
        },
      ],
    });
    const fixture = MockRender(
      '<shared-alias><span></span></shared-alias>',
    );
    const host = ngMocks.find(fixture, SharedAliasComponent);
    expect(host.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(host, enabled)).toBe(false);

    // Angular resolves the public alias separately when projected content requests it.
    target = 'remote';
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(true);
    const resolved = reads;
    expect(host.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(host, enabled, undefined)).toBe(false);
    expect(ngMocks.findInstance(host, enabled)).toBe(false);
    expect(ngMocks.findInstances(host, enabled)).toEqual([false]);
    expect(reads).toBe(resolved);
    expect(calls).toBe(0);
  });

  it('follows TestBed when it overrides a private alias and a public value', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let calls = 0;
    @Component({
      selector: 'private-override',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: enabled, useValue: true }],
      viewProviders: [{ provide: enabled, useExisting: 'source' }],
    })
    class PrivateOverrideComponent {}

    TestBed.configureTestingModule({
      declarations: [PrivateOverrideComponent],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    TestBed.overrideProvider(enabled, {
      useFactory: () => {
        calls += 1;
        return false;
      },
      deps: [],
    });
    const fixture = MockRender(
      '<private-override></private-override>',
    );
    const host = ngMocks.find(fixture, 'private-override');
    // Some TestBed implementations replace only public providers.
    const previous = calls;
    expect(host.injector.get(enabled)).toBe(false);
    const local = calls > previous;
    expect(ngMocks.get(host, enabled, undefined)).toBe(
      local ? false : undefined,
    );
    expect(ngMocks.findInstances(host, enabled)).toEqual(
      local ? [false] : [],
    );
  });

  it('keeps a forwarded value when TestBed moves a private alias to the last slot', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    @Component({
      selector: 'private-order',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        { provide: enabled, useValue: true },
        { provide: 'extra', useValue: 'first' },
        { provide: 'extra', useValue: 'second' },
      ],
      viewProviders: [
        {
          get provide() {
            reads += 1;
            return enabled;
          },
          useExisting: 'source',
        },
        { provide: forwardRef(() => other), useValue: false },
      ],
    })
    class PrivateOrderComponent {}

    TestBed.configureTestingModule({
      declarations: [PrivateOrderComponent],
      providers: [
        { provide: 'source', useValue: false },
        { provide: other, useValue: false },
      ],
    });
    TestBed.overrideProvider(enabled, { useValue: false });
    const fixture = MockRender('<private-order></private-order>');
    const host = ngMocks.find(fixture, PrivateOrderComponent);
    expect(host.injector.get(other)).toBe(false);
    const compiledReads = reads;
    expect(ngMocks.get(host, other, undefined)).toBe(false);
    expect(ngMocks.findInstances(host, other)).toEqual([false]);
    expect(reads).toBe(compiledReads);
  });

  it('preserves a private alias when only the module provider is overridden', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let calls = 0;
    @Component({
      selector: 'private-only',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [{ provide: enabled, useExisting: 'source' }],
    })
    class PrivateOnlyComponent {}

    TestBed.configureTestingModule({
      declarations: [PrivateOnlyComponent],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useValue: true },
      ],
    });
    TestBed.overrideProvider(enabled, {
      useFactory: () => {
        calls += 1;
        return false;
      },
      deps: [],
    });
    const fixture = MockRender('<private-only></private-only>');
    const host = ngMocks.find(fixture, 'private-only');
    // The host has no public provider to trigger TestBed's override.
    expect(host.injector.get(enabled)).toBe(false);
    expect(calls).toBe(0);
    expect(ngMocks.get(host, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(host, enabled)).toEqual([]);
    expect(calls).toBe(1);
  });

  it('limits an override of a shared provider list to the patched declaration', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const shared = [{ provide: enabled, useExisting: 'source' }];
    let calls = 0;
    @Directive({
      selector: '[publicAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: shared,
    })
    class PublicAlias {}

    @Component({
      selector: 'private-copy',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: shared,
    })
    class PrivateCopy {}

    TestBed.configureTestingModule({
      declarations: [PublicAlias, PrivateCopy],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useValue: true },
      ],
    });
    TestBed.overrideProvider(enabled, {
      useFactory: () => {
        calls += 1;
        return false;
      },
      deps: [],
    });
    const fixture = MockRender(
      '<span publicAlias></span><private-copy></private-copy>',
    );
    const child = ngMocks.find(fixture, 'span');
    const host = ngMocks.find(fixture, PrivateCopy);
    expect(ngMocks.get(child, enabled)).toBe(false);
    expect(calls).toBe(1);

    // TestBed patched the directive. The component still inherits its private alias target.
    expect(host.injector.get(enabled)).toBe(false);
    expect(calls).toBe(1);
    expect(ngMocks.get(host, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(host, enabled)).toEqual([]);
    expect(calls).toBe(2);
  });

  it('keeps a forwarded private recipe ahead of an inherited public alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    @Component({
      selector: 'private-recipe',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: enabled, useExisting: 'source' }],
      viewProviders: [
        forwardRef(() => {
          reads += 1;
          return { provide: enabled, useValue: false };
        }),
      ],
    })
    class PrivateRecipeComponent {}

    TestBed.configureTestingModule({
      declarations: [PrivateRecipeComponent],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender('<private-recipe></private-recipe>');
    const host = ngMocks.find(fixture, 'private-recipe');
    expect(host.injector.get(enabled)).toBe(false);
    const compiledReads = reads;
    expect(ngMocks.get(host, enabled, undefined)).toBe(false);
    expect(ngMocks.findInstances(host, enabled)).toEqual([false]);
    expect(reads).toBe(compiledReads);
  });

  it('keeps a forwarded private multi provider local without creating the module value', () => {
    let calls = 0;
    let reads = 0;
    const items = new InjectionToken<Service[]>('items');
    @Component({
      selector: 'private-multi',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        forwardRef(() => {
          reads += 1;
          return {
            provide: items,
            multi: true,
            useExisting: Service,
          };
        }),
      ],
    })
    class PrivateMulti {}

    TestBed.configureTestingModule({
      declarations: [PrivateMulti],
      providers: [
        Service,
        {
          provide: items,
          useFactory: () => {
            calls += 1;
            return [];
          },
        },
      ],
    });
    const fixture = MockRender('<private-multi></private-multi>');
    const host = ngMocks.find(fixture, PrivateMulti);
    const values = host.injector.get(items);
    const compiledReads = reads;
    expect(values).toEqual([ngMocks.get(Service)]);
    expect(ngMocks.get(host, items)).toBe(values);
    expect(ngMocks.findInstances(host, items)).toEqual([values]);
    expect(reads).toBe(compiledReads);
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

  it('resolves a public alias to the attached directive despite a private provider for its token', () => {
    let calls = 0;
    @Directive({
      selector: '[attached]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class AttachedDirective {}

    @Component({
      selector: 'public-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: VALUE, useExisting: AttachedDirective }],
      viewProviders: [
        { provide: AttachedDirective, useValue: new Service() },
      ],
    })
    class PublicAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [AttachedDirective, PublicAliasComponent],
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
    const fixture = MockRender(
      '<public-alias attached></public-alias>',
    );
    const child = ngMocks.find(fixture, 'public-alias');
    const instance = child.injector.get(VALUE);
    expect(instance instanceof AttachedDirective).toBe(true);
    expect(child.injector.get(AttachedDirective)).not.toBe(instance);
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
