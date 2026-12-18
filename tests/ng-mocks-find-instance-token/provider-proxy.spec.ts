import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  forwardRef,
  InjectionToken,
} from '@angular/core';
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

  it('excludes an inherited alias when a proxy hides the provider descriptors', () => {
    const hidden = new InjectionToken<object>('hidden');
    @Directive({
      selector: '[aliasParent]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        Service,
        { provide: VALUE, useExisting: Service },
        { provide: hidden, useExisting: Service },
      ],
    })
    class AliasParent {}

    const alias = new Proxy(
      { provide: VALUE, useExisting: Service },
      { getOwnPropertyDescriptor: () => undefined },
    );
    // This alias exposes its target only to Angular's property read.
    const readAlias = new Proxy(
      {
        provide: hidden,
        useFactory: undefined,
        useExisting: Service,
        useClass: Service,
      },
      {
        getOwnPropertyDescriptor: (target, key) =>
          key === 'useExisting'
            ? undefined
            : Object.getOwnPropertyDescriptor(target, key),
        has: (target, key) => key !== 'useExisting' && key in target,
      },
    );
    @Directive({
      selector: '[proxyAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [alias, readAlias],
    })
    class ProxyAlias {}

    TestBed.configureTestingModule({
      declarations: [AliasParent, ProxyAlias],
    });
    const fixture = MockRender(
      '<div aliasParent><span proxyAlias></span></div>',
    );
    const parent = ngMocks.find(fixture, AliasParent);
    const child = ngMocks.find(fixture, ProxyAlias);
    const service = parent.injector.get(Service);

    expect(child.injector.get(VALUE)).toBe(service);
    expect(child.injector.get(hidden)).toBe(service);
    expect(ngMocks.get(child, hidden, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, hidden)).toEqual([]);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(ngMocks.findInstances(parent, VALUE)).toEqual([service]);
  });

  it('excludes a hidden container alias before and after the container resolves it', () => {
    const alias = new Proxy(
      { provide: VALUE, useExisting: Service },
      { getOwnPropertyDescriptor: () => undefined },
    );
    @Directive({
      selector: '[containerAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [alias],
    })
    class ContainerAlias {}

    TestBed.configureTestingModule({
      declarations: [ContainerAlias],
      providers: [Service, { provide: VALUE, useExisting: Service }],
    });
    const fixture = MockRender(
      '<ng-container #anchor containerAlias><span containerAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
    expect(anchor.injector.get(VALUE)).toBe(ngMocks.get(Service));
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
  });

  it('registers the factory returned by a provider list proxy', () => {
    const hidden = new InjectionToken<string>('hidden');
    const providers = new Proxy(
      [
        { provide: VALUE, useFactory: () => new Service() },
        { provide: hidden, useFactory: () => 'visible' },
      ],
      {
        getOwnPropertyDescriptor: (list, key) =>
          key === '1'
            ? undefined
            : Object.getOwnPropertyDescriptor(list, key),
        get: (list, key, self) =>
          key === '0'
            ? { provide: VALUE, useFactory: () => local }
            : Reflect.get(list, key, self),
      },
    );
    @Directive({
      selector: '[proxyList]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers,
    })
    class ProxyList {}
    TestBed.configureTestingModule({ declarations: [ProxyList] });
    const fixture = MockRender('<span proxyList></span>');
    const child = ngMocks.find(fixture, ProxyList);

    expect(child.injector.get(VALUE)).toBe(local);
    expect(ngMocks.get(child, VALUE)).toBe(local);
    expect(ngMocks.get(child, hidden)).toBe('visible');
  });

  it('reads a value provider from a list proxy once during registration', () => {
    let reads = 0;
    const providers = new Proxy(
      [{ provide: VALUE, useValue: local }],
      {
        get: (list, key, self) => {
          if (key === '0') {
            reads += 1;
            if (reads > 1) {
              return { provide: VALUE, useValue: new Service() };
            }
          }
          return Reflect.get(list, key, self);
        },
      },
    );
    @Directive({
      selector: '[dynamicList]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers,
    })
    class DynamicList {}

    TestBed.configureTestingModule({
      declarations: [DynamicList],
      imports: [CommonModule],
    });
    const fixture = MockRender(
      '<span *ngIf="show" dynamicList></span>',
      { show: false },
    );

    // Count only registration and lookup. The first read matches the array descriptor.
    reads = 0;
    fixture.componentInstance.show = true;
    fixture.detectChanges();
    const child = ngMocks.find(fixture, DynamicList);
    expect(child.injector.get(VALUE)).toBe(local);
    expect(ngMocks.get(child, VALUE)).toBe(local);
    expect(ngMocks.findInstances(child, VALUE)).toEqual([local]);
    expect(reads).toBe(1);
  });

  it('uses the first private provider returned by a list proxy', () => {
    let reads = 0;
    const viewProviders = new Proxy(
      [{ provide: VALUE, useValue: local }],
      {
        get: (list, key, self) => {
          if (key === '0') {
            reads += 1;
            if (reads > 1) {
              return { provide: VALUE, useValue: new Service() };
            }
          }
          return Reflect.get(list, key, self);
        },
      },
    );
    @Component({
      selector: 'private-list',
      template: '',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      viewProviders,
    })
    class PrivateList {}
    TestBed.configureTestingModule({
      declarations: [PrivateList],
      imports: [CommonModule],
    });
    const fixture = MockRender(
      '<private-list *ngIf="show"></private-list>',
      { show: false },
    );

    reads = 0;
    fixture.componentInstance.show = true;
    fixture.detectChanges();
    const child = ngMocks.find(fixture, PrivateList);
    expect(child.injector.get(VALUE)).toBe(local);
    expect(ngMocks.get(child, VALUE)).toBe(local);
    expect(ngMocks.findInstances(child, VALUE)).toEqual([local]);
    expect(reads).toBe(1);
  });

  it('keeps a container getter lazy until Angular resolves its target', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let current = 'local';
    let reads = 0;
    const alias = {
      provide: enabled,
      get useExisting() {
        reads += 1;
        return current;
      },
    };
    @Directive({
      selector: '[lazyAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: 'local', useValue: true }, alias],
    })
    class LazyAlias {}
    @Directive({
      selector: '[inheritedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class InheritedAlias {}
    TestBed.configureTestingModule({
      declarations: [LazyAlias, InheritedAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor lazyAlias><span inheritedAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');
    current = 'source';
    const registered = reads;

    expect(child.injector.get(enabled)).toBe(false);
    expect(reads).toBe(registered);
    // Both helpers fall back to the container. Only Angular's first resolution reads the getter.
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(reads).toBe(registered + 1);
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(reads).toBe(registered + 1);
  });

  it('uses the updated target of a pending container alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const alias = { provide: enabled, useExisting: 'local' };
    @Directive({
      selector: '[lazyAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: 'local', useValue: true }, alias],
    })
    class LazyAlias {}
    @Directive({
      selector: '[inheritedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class InheritedAlias {}
    TestBed.configureTestingModule({
      declarations: [LazyAlias, InheritedAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor lazyAlias><span inheritedAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    // Ivy reads the alias target again when it first creates the provider.
    alias.useExisting = 'source';
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
  });

  it('follows a hidden alias changed before the container resolves it', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const alias = new Proxy(
      { provide: enabled, useExisting: 'local' },
      {
        getOwnPropertyDescriptor: (target, key) =>
          key === 'useExisting'
            ? undefined
            : Object.getOwnPropertyDescriptor(target, key),
      },
    );
    @Directive({
      selector: '[hiddenAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: 'local', useValue: true }, alias],
    })
    class HiddenAlias {}
    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class ChildAlias {}
    TestBed.configureTestingModule({
      declarations: [HiddenAlias, ChildAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor hiddenAlias><span childAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    alias.useExisting = 'source';
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
  });

  it('uses the live alias when the proxy initially agrees with its descriptor', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let current = 'local';
    const alias = new Proxy(
      { provide: enabled, useExisting: 'local' },
      {
        get: (target, key, self) =>
          key === 'useExisting'
            ? current
            : Reflect.get(target, key, self),
      },
    );
    @Directive({
      selector: '[liveAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: 'local', useValue: true }, alias],
    })
    class LiveAlias {}
    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class ChildAlias {}
    TestBed.configureTestingModule({
      declarations: [LiveAlias, ChildAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor liveAlias><span childAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    current = 'source';
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
  });

  it('reads a pending container proxy only once when resolving an inherited alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads: number | undefined;
    let calls = 0;
    const alias = new Proxy(
      { provide: enabled, useExisting: 'source' },
      {
        get: (target, key, self) => {
          if (key === 'useExisting' && reads !== undefined) {
            reads += 1;
            if (reads > 1) {
              return 'local';
            }
          }
          return Reflect.get(target, key, self);
        },
      },
    );
    @Directive({
      selector: '[proxyAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: 'local',
          useFactory: () => {
            calls += 1;
            return true;
          },
        },
        alias,
      ],
    })
    class ProxyAlias {}
    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class ChildAlias {}
    TestBed.configureTestingModule({
      declarations: [ProxyAlias, ChildAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor proxyAlias><span childAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    // Angular's first read after registration selects the module value.
    reads = 0;
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(reads).toBe(1);
    expect(calls).toBe(0);
  });

  it('discards the proxy target when a child lookup leaves the container alias lazy', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let current = 'local';
    let calls = 0;
    const alias = new Proxy(
      { provide: enabled, useExisting: 'local' },
      {
        get: (target, key, self) =>
          key === 'useExisting'
            ? current
            : Reflect.get(target, key, self),
      },
    );
    @Directive({
      selector: '[lazyAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: 'local',
          useFactory: () => {
            calls += 1;
            return true;
          },
        },
        alias,
      ],
    })
    class LazyAlias {}
    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class ChildAlias {}
    TestBed.configureTestingModule({
      declarations: [LazyAlias, ChildAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor lazyAlias><span childAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    expect(ngMocks.get(child, enabled)).toBe(false);
    expect(calls).toBe(0);

    // The container has not resolved its alias yet. Its first injection sees the new target.
    current = 'source';
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(calls).toBe(0);
  });

  it('invokes a factory without using its own apply property', () => {
    const factory = Object.assign(() => local, {
      apply: () => new Service(),
    });
    @Directive({
      selector: '[localFactory]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: VALUE, useFactory: factory }],
    })
    class LocalFactory {}

    TestBed.configureTestingModule({ declarations: [LocalFactory] });
    const fixture = MockRender('<span localFactory></span>');
    const child = ngMocks.find(fixture, LocalFactory);

    expect(child.injector.get(VALUE)).toBe(local);
    expect(ngMocks.get(child, VALUE)).toBe(local);
  });

  it('uses the alias when a proxy returns an unset factory', () => {
    const alias = new Proxy(
      {
        provide: VALUE,
        useFactory: () => new Service(),
        useExisting: Service,
      },
      {
        get: (target, key, receiver) =>
          key === 'useFactory'
            ? undefined
            : Reflect.get(target, key, receiver),
      },
    );
    @Directive({
      selector: '[factoryAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [alias],
    })
    class FactoryAlias {}

    TestBed.configureTestingModule({
      declarations: [FactoryAlias],
      providers: [Service, { provide: VALUE, useExisting: Service }],
    });
    const fixture = MockRender('<span factoryAlias></span>');
    const child = ngMocks.find(fixture, FactoryAlias);

    expect(child.injector.get(VALUE)).toBe(ngMocks.get(Service));
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
  });

  it('tracks a forwarded alias when a proxy hides it from the in operator', () => {
    const source = new InjectionToken<boolean>('source');
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    const alias = new Proxy(
      { provide: enabled, useExisting: forwardRef(() => source) },
      {
        has: (target, key) => key !== 'useExisting' && key in target,
      },
    );
    @Directive({
      selector: '[hiddenAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: other, useValue: false }, alias],
    })
    class HiddenAlias {}

    TestBed.configureTestingModule({
      declarations: [HiddenAlias],
      providers: [
        { provide: source, useValue: false },
        { provide: enabled, useExisting: source },
      ],
    });
    const fixture = MockRender('<span hiddenAlias></span>');
    const child = ngMocks.find(fixture, HiddenAlias);

    // The local provider holds the same value as the inherited alias.
    expect(child.injector.get(other)).toBe(false);
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, other)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
  });

  it('keeps a local value beside multi providers with hidden flags', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const items = new InjectionToken<string[]>('items');
    const hidden = new Proxy(
      { provide: items, useValue: 'second', multi: true },
      {
        getOwnPropertyDescriptor: (target, key) =>
          key === 'multi'
            ? undefined
            : Object.getOwnPropertyDescriptor(target, key),
      },
    );
    @Directive({
      selector: '[hiddenMulti]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: items, useValue: 'first', multi: true },
        hidden,
        {
          provide: enabled,
          useValue: false,
          get multi() {
            return false;
          },
        },
      ],
    })
    class HiddenMulti {}

    TestBed.configureTestingModule({
      declarations: [HiddenMulti],
      providers: [{ provide: enabled, useValue: false }],
    });
    const fixture = MockRender('<span hiddenMulti></span>');
    const child = ngMocks.find(fixture, HiddenMulti);

    // The local singleton and the parent have the same value.
    expect(ngMocks.get(child, enabled)).toBe(false);
    expect(ngMocks.get(child, items)).toEqual(['first', 'second']);
    expect(ngMocks.findInstances(child, enabled)).toEqual([false]);
  });

  it('keeps the local value when a proxy replaces an inherited alias', () => {
    const source = new InjectionToken<boolean>('source');
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    const replacement = new Proxy(
      { provide: other, useValue: false },
      {
        get: (target, key, receiver) =>
          key === 'provide'
            ? enabled
            : Reflect.get(target, key, receiver),
      },
    );
    @Directive({
      selector: '[proxyReplacement]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useExisting: source },
        replacement,
      ],
    })
    class ProxyReplacementDirective {}

    TestBed.configureTestingModule({
      declarations: [ProxyReplacementDirective],
      providers: [
        { provide: source, useValue: false },
        { provide: enabled, useExisting: source },
      ],
    });
    const fixture = MockRender('<span proxyReplacement></span>');
    const child = ngMocks.find(fixture, ProxyReplacementDirective);

    // Angular registers the proxy's value for enabled. Its descriptor still lists other.
    expect(child.injector.get(enabled)).toBe(false);
    expect(child.injector.get(other, null)).toBeNull();
    expect(ngMocks.get(child, enabled, undefined)).toBe(false);
    expect(ngMocks.findInstance(child, enabled, undefined)).toBe(
      false,
    );
    expect(ngMocks.findInstances(child, enabled)).toEqual([false]);
  });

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
