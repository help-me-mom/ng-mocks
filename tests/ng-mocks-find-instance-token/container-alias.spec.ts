import { CommonModule } from '@angular/common';
import {
  Directive,
  ElementRef,
  forwardRef,
  InjectionToken,
  Provider,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-find-instance-token:container-alias', () => {
  const token = new InjectionToken<object>('alias');
  let calls = 0;
  class ClassToken {}
  class Service {}

  @Directive({
    selector: '[lazyAncestor]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [
      Service,
      { provide: ClassToken, useExisting: token },
      {
        provide: token,
        useFactory: () => {
          calls += 1;
          return {};
        },
      },
    ],
  })
  class LazyAncestor {}

  @Directive({
    selector: '[containerAlias]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [
      Service,
      { provide: token, useExisting: Service },
      { provide: ClassToken, useExisting: Service },
    ],
  })
  class ContainerAlias {}

  @Directive({
    selector: '[childAlias]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [
      { provide: token, useExisting: Service },
      { provide: ClassToken, useExisting: Service },
    ],
  })
  class ChildAlias {}

  @Directive({
    selector: '[serviceOnly]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [Service],
  })
  class ServiceOnly {}

  @Directive({
    selector: '[containerLink]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [Service, { provide: ClassToken, useExisting: token }],
  })
  class ContainerLink {}

  let reads = 0;
  @Directive({
    selector: '[forwardedChild]',
    ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    providers: [
      {
        provide: token,
        useExisting: forwardRef(() => {
          reads += 1;
          return Service;
        }),
      },
    ],
  })
  class ForwardedChild {}

  beforeEach(() => {
    calls = 0;
    TestBed.configureTestingModule({
      declarations: [
        ContainerAlias,
        ChildAlias,
        LazyAncestor,
        ServiceOnly,
        ContainerLink,
        ForwardedChild,
      ],
    });
  });

  it('keeps the factory behind an unrelated container alias lazy', () => {
    @Directive({
      selector: '[otherAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: 'other',
          useFactory: () => {
            calls += 1;
            return new Service();
          },
        },
        { provide: token, useExisting: 'other' },
      ],
    })
    class OtherAlias {}
    TestBed.configureTestingModule({
      declarations: [OtherAlias],
      providers: [Service],
    });
    const fixture = MockRender(
      '<ng-container otherAlias><span childAlias></span></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, token)).toBe(
      child.injector.get(Service),
    );
    expect(calls).toBe(0);
  });

  it('gets the container alias without creating the DOM ancestor provider', () => {
    const fixture = MockRender(
      '<div lazyAncestor><ng-container containerAlias><span childAlias></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(token);
    expect(ngMocks.get(child, token)).toBe(instance);
    expect(calls).toBe(0);
  });

  it('finds the container alias without creating the DOM ancestor provider', () => {
    const fixture = MockRender(
      '<div lazyAncestor><ng-container containerAlias><span childAlias></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(token);
    expect(ngMocks.findInstance(child, token)).toBe(instance);
    expect(calls).toBe(0);
  });

  it('keeps the DOM ancestor provider lazy for a class alias', () => {
    const fixture = MockRender(
      '<div lazyAncestor><ng-container containerAlias><span childAlias></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(Service);
    expect(ngMocks.get(child, ClassToken)).toBe(instance);
    expect(ngMocks.findInstance(child, ClassToken)).toBe(instance);
    expect(calls).toBe(0);
  });

  it('keeps the DOM ancestor provider lazy for a class inherited from the container', () => {
    const fixture = MockRender(
      '<div lazyAncestor><ng-container containerAlias><span></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(Service);
    expect(ngMocks.get(child, ClassToken)).toBe(instance);
    expect(ngMocks.findInstance(child, ClassToken)).toBe(instance);
    expect(ngMocks.findInstances(child, ClassToken)).toEqual([
      instance,
    ]);
    expect(calls).toBe(0);
  });

  it('keeps the DOM ancestor lazy when the container supplies an alias to ElementRef', () => {
    @Directive({
      selector: '[anchorElement]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: Service, useExisting: ElementRef }],
    })
    class AnchorElement {}

    TestBed.configureTestingModule({ declarations: [AnchorElement] });
    const fixture = MockRender(
      '<div lazyAncestor><ng-container anchorElement><span childAlias></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(token);
    expect(instance instanceof ElementRef).toBe(true);
    expect(ngMocks.get(child, token)).toBe(instance);
    expect(ngMocks.findInstances(child, token)).toEqual([instance]);
    expect(calls).toBe(0);
  });

  it('resolves a forwarded child alias to the ElementRef of its container', () => {
    @Directive({
      selector: '[anchorElement]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: Service, useExisting: ElementRef }],
    })
    class AnchorElement {}

    TestBed.configureTestingModule({ declarations: [AnchorElement] });
    const fixture = MockRender(
      '<div lazyAncestor><ng-container anchorElement><span forwardedChild></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(token);
    const initial = reads;
    expect(ngMocks.get(child, token)).toBe(instance);
    expect(ngMocks.findInstances(child, token)).toEqual([instance]);
    expect(calls).toBe(0);
    expect(reads).toBe(initial);
  });

  it('excludes a forwarded alias to the ViewContainerRef of the parent element', () => {
    TestBed.overrideDirective(ContainerAlias, {
      set: {
        providers: [
          { provide: Service, useExisting: ViewContainerRef },
          { provide: token, useExisting: Service },
        ],
      },
    });
    const fixture = MockRender(
      '<div containerAlias><span forwardedChild></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(token)).toBe(
      ngMocks.find(fixture, 'div').injector.get(token),
    );
    expect(ngMocks.get(child, token, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, token)).toEqual([]);
  });

  it('excludes a forwarded alias to the TemplateRef outside the child scope', () => {
    // View Engine skips providers on the anchor when it searches a parent view.
    TestBed.overrideDirective(ContainerAlias, {
      set: {
        providers: [
          { provide: Service, useFactory: () => body },
          { provide: token, useExisting: Service },
        ],
      },
    });
    const fixture = MockRender(`
      <ng-template #body></ng-template>
      <div containerAlias><span forwardedChild></span></div>
    `);
    const body = ngMocks
      .reveal(fixture, '#body')
      .injector.get(TemplateRef);
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.find(fixture, 'div').injector.get(token)).toBe(
      body,
    );
    expect(child.injector.get(token)).toBe(body);
    expect(ngMocks.get(child, token, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, token)).toEqual([]);
  });

  it('leaves a custom view container without Angular storage on the parent', () => {
    let reads = 0;
    const container: ViewContainerRef = Object.create(
      ViewContainerRef.prototype,
      {
        element: {
          get: () => {
            reads += 1;
            return undefined;
          },
        },
      },
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: Service, useValue: container },
        { provide: token, useExisting: Service },
      ],
    });
    const fixture = MockRender(
      '<div><span forwardedChild></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(token)).toBe(container);
    expect(ngMocks.get(child, token, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, token)).toEqual([]);
    expect(reads).toBe(0);
  });

  it('does not read an inherited template reference getter to locate its owner', () => {
    let reads = 0;
    const prototype = Object.create(TemplateRef.prototype, {
      elementRef: {
        get: () => {
          reads += 1;
          return undefined;
        },
      },
    });
    const template: TemplateRef<object> = Object.create(prototype);
    TestBed.configureTestingModule({
      providers: [
        { provide: Service, useValue: template },
        { provide: token, useExisting: Service },
      ],
    });
    const fixture = MockRender(
      '<div><span forwardedChild></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(token)).toBe(template);
    expect(ngMocks.get(child, token, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, token)).toEqual([]);
    expect(reads).toBe(0);
  });

  it('keeps the DOM ancestor lazy when only the alias target is on the container', () => {
    const fixture = MockRender(
      '<div lazyAncestor><ng-container serviceOnly><span childAlias></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(Service);
    expect(ngMocks.get(child, token)).toBe(instance);
    expect(ngMocks.findInstance(child, token)).toBe(instance);
    expect(ngMocks.findInstances(child, token)).toEqual([instance]);
    expect(calls).toBe(0);
  });

  it('keeps the ancestor lazy when a template renders at its own anchor', () => {
    TestBed.configureTestingModule({ imports: [CommonModule] });
    const fixture = MockRender(`
      <div lazyAncestor>
        <ng-template #body serviceOnly [ngTemplateOutlet]="body">
          <span childAlias></span>
        </ng-template>
      </div>
    `);
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(Service);
    expect(ngMocks.get(child, token)).toBe(instance);
    expect(ngMocks.findInstance(child, token)).toBe(instance);
    expect(ngMocks.findInstances(child, token)).toEqual([instance]);
    expect(calls).toBe(0);
  });

  it('leaves a template anchor factory lazy when the child aliases a module service', () => {
    const service = new Service();
    const anchor = { value: 'anchor' };
    @Directive({
      selector: '[anchorOnly]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: token,
          useFactory: () => {
            calls += 1;
            return anchor;
          },
        },
      ],
    })
    class AnchorOnly {}

    TestBed.configureTestingModule({
      declarations: [AnchorOnly],
      imports: [CommonModule],
      providers: [{ provide: Service, useValue: service }],
    });
    const fixture = MockRender(`
      <ng-template #body anchorOnly [ngTemplateOutlet]="body">
        <span childAlias></span>
      </ng-template>
    `);
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(token)).toBe(service);
    expect(ngMocks.get(child, token)).toBe(service);
    expect(ngMocks.findInstance(child, token)).toBe(service);
    expect(calls).toBe(0);

    // Only the plural search needs to resolve both registrations.
    const instances = ngMocks.findInstances(child, token);
    expect(instances.length).toBe(2);
    expect(instances[0]).toBe(service);
    expect(instances[1]).toBe(anchor);
    expect(calls).toBe(1);
  });

  it('collects a separate outlet alias when the declaration ancestor fails', () => {
    TestBed.configureTestingModule({
      imports: [CommonModule],
    }).overrideDirective(LazyAncestor, {
      set: {
        providers: [
          Service,
          {
            provide: token,
            useFactory: () => {
              calls += 1;
              throw new Error('declaration ancestor failed');
            },
          },
        ],
      },
    });
    const fixture = MockRender(`
      <div lazyAncestor>
        <ng-template #body><span childAlias></span></ng-template>
      </div>
      <ng-container #outlet containerAlias [ngTemplateOutlet]="body"></ng-container>
    `);
    const child = ngMocks.find(fixture, 'span');
    const outlet = ngMocks.reveal(fixture, '#outlet');
    const service = ngMocks
      .find(fixture, 'div')
      .injector.get(Service);
    const other = outlet.injector.get(token);
    expect(child.injector.get(token)).toBe(service);
    expect(other).not.toBe(service);
    expect(calls).toBe(0);

    // The outlet is in scope. The declaration ancestor is only a comparison.
    const instances = ngMocks.findInstances(child, token);
    expect(instances.length).toBe(2);
    expect(instances[0]).toBe(service);
    expect(instances[1]).toBe(other);
    expect(calls).toBe(1);
  });

  it('propagates the first failure when the template renders at its own anchor', () => {
    const failure = new Error('anchor factory failed');
    TestBed.configureTestingModule({
      imports: [CommonModule],
      providers: [Service],
    }).overrideDirective(LazyAncestor, {
      set: {
        providers: [
          {
            provide: token,
            useFactory: () => {
              calls += 1;
              throw failure;
            },
          },
        ],
      },
    });
    const fixture = MockRender(`
      <ng-template #body lazyAncestor [ngTemplateOutlet]="body">
        <span childAlias></span>
      </ng-template>
    `);
    const child = ngMocks.find(fixture, 'span');
    expect(ngMocks.get(child, token)).toBe(ngMocks.get(Service));
    expect(calls).toBe(0);

    // A comparison that swallows this error would retry the same provider.
    expect(() => ngMocks.findInstances(child, token)).toThrow(
      failure,
    );
    expect(calls).toBe(1);
  });

  it('uses the resolved container service without evaluating a forwarded alias again', () => {
    const fixture = MockRender(
      '<div lazyAncestor><ng-container serviceOnly><span forwardedChild></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(token);
    const initial = reads;
    expect(ngMocks.get(child, token)).toBe(instance);
    expect(ngMocks.findInstance(child, token)).toBe(instance);
    expect(ngMocks.findInstances(child, token)).toEqual([instance]);
    expect(reads).toBe(initial);
    expect(calls).toBe(0);
  });

  it('leaves a different container alias lazy when the child targets its service', () => {
    const fixture = MockRender(
      '<div lazyAncestor><ng-container containerLink><span childAlias></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(Service);
    expect(ngMocks.get(child, ClassToken)).toBe(instance);
    expect(ngMocks.findInstance(child, ClassToken)).toBe(instance);
    expect(calls).toBe(0);

    // The plural search also checks the container alias, which belongs to the outer element.
    expect(ngMocks.findInstances(child, ClassToken)).toEqual([
      instance,
    ]);
    expect(calls).toBe(1);
  });

  it('leaves a separate container factory lazy when the child aliases its service', () => {
    const fixture = MockRender(
      '<ng-container lazyAncestor><span childAlias></span></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = child.injector.get(Service);
    expect(ngMocks.get(child, token)).toBe(instance);
    expect(ngMocks.findInstance(child, token)).toBe(instance);
    expect(calls).toBe(0);
  });

  it('excludes an alias inherited through the container from an outer element', () => {
    const fixture = MockRender(
      '<div containerAlias><ng-container childAlias><span childAlias></span></ng-container></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(token)).toBe(
      ngMocks.find(fixture, 'div').injector.get(token),
    );
    expect(ngMocks.get(child, token, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, token, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, token)).toEqual([]);
  });

  it('excludes an inherited alias before and after the container resolves it', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    @Directive({
      selector: '[enabledAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class EnabledAlias {}

    @Directive({
      selector: '[otherValue]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: other, useValue: false }],
    })
    class OtherValue {}

    TestBed.configureTestingModule({
      declarations: [EnabledAlias, OtherValue],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor enabledAlias otherValue><span enabledAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    // The container has an equal local value. Both aliases still target the module provider.
    expect(anchor.injector.get(other)).toBe(false);
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();

    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
  });

  it('preserves provider precedence before and after the container resolves an alias', () => {
    const source = new Service();
    const base = { provide: token, useClass: Service };
    @Directive({
      selector: '[classAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ ...base, useExisting: 'source' }],
    })
    class ClassAlias {}

    TestBed.configureTestingModule({
      declarations: [ClassAlias],
      providers: [
        { provide: 'source', useValue: source },
        { provide: token, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor classAlias><span classAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    // Ivy selects the alias even though it reads useClass for destroy hooks.
    // View Engine creates a local class instance on each node.
    const ivy = 'ɵdir' in ClassAlias;
    const instance = child.injector.get(token);
    const expected = ivy ? undefined : instance;
    expect(instance === source).toBe(ivy);
    expect(ngMocks.get(child, token, undefined)).toBe(expected);
    expect(ngMocks.findInstance(child, token, undefined)).toBe(
      expected,
    );

    expect(anchor.injector.get(token) === source).toBe(ivy);
    expect(ngMocks.get(child, token, undefined)).toBe(expected);
    expect(ngMocks.findInstance(child, token, undefined)).toBe(
      expected,
    );
  });

  it('excludes an inherited container alias beside a forwarded replacement', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    @Directive({
      selector: '[mixedKeys]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useExisting: 'source' },
        { provide: other, useValue: true },
        { provide: forwardRef(() => other), useValue: false },
      ],
    })
    class MixedKeys {}

    TestBed.configureTestingModule({
      declarations: [MixedKeys],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor mixedKeys><span mixedKeys></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    // The forwarded key replaces only the other value. The alias still targets the module.
    expect(anchor.injector.get(other)).toBe(false);
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
  });

  it('leaves the container class lazy when its alias getter is unset', () => {
    let reads = 0;
    class AnchorService {
      public constructor() {
        calls += 1;
      }
    }

    const recipe = {
      provide: token,
      get useExisting() {
        reads += 1;
        return undefined;
      },
      useClass: AnchorService,
    };
    @Directive({
      selector: '[classFallback]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [recipe],
    })
    class ClassFallback {}

    TestBed.configureTestingModule({
      declarations: [ClassFallback],
      providers: [Service],
    });
    const fixture = MockRender(
      '<ng-container classFallback><span childAlias></span></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    const service = ngMocks.get(Service);
    const compiledReads = reads;

    // The child aliases the module service. Only the plural lookup needs the container class.
    expect(ngMocks.get(child, token)).toBe(service);
    expect(ngMocks.findInstance(child, token)).toBe(service);
    expect(calls).toBe(0);
    const instances = ngMocks.findInstances(child, token);
    expect(instances.length).toBe(2);
    expect(instances[0]).toBe(service);
    expect(instances[1] instanceof AnchorService).toBe(true);
    expect(calls).toBe(1);
    expect(reads).toBe(compiledReads);
  });

  it('leaves a forwarded container factory lazy when its getter takes precedence over an alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    const recipe = {
      provide: enabled,
      useExisting: 'source',
      get useFactory() {
        reads += 1;
        return () => {
          calls += 1;
          return true;
        };
      },
    };
    @Directive({
      selector: '[factoryGetter]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [forwardRef(() => recipe)],
    })
    class FactoryGetter {}

    @Directive({
      selector: '[enabledAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class FactoryChildAlias {}

    TestBed.configureTestingModule({
      declarations: [FactoryGetter, FactoryChildAlias],
      providers: [{ provide: 'source', useValue: false }],
    });
    const fixture = MockRender(
      '<ng-container factoryGetter><span enabledAlias></span></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // Angular selected the factory during registration. Only the plural lookup needs its value.
    expect(ngMocks.get(child, enabled)).toBe(false);
    expect(ngMocks.findInstance(child, enabled)).toBe(false);
    expect(calls).toBe(0);
    expect(reads).toBe(compiledReads);
    expect(ngMocks.findInstances(child, enabled)).toEqual([
      false,
      true,
    ]);
    expect(calls).toBe(1);
  });

  it('leaves a container factory lazy beside a forwarded replacement', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    @Directive({
      selector: '[anchorFactory]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: enabled,
          useFactory: () => {
            calls += 1;
            return true;
          },
        },
        { provide: other, useValue: true },
        {
          provide: forwardRef(() => {
            reads += 1;
            return other;
          }),
          useValue: false,
        },
      ],
    })
    class AnchorFactory {}

    @Directive({
      selector: '[enabledAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class ValueKeyAlias {}

    TestBed.configureTestingModule({
      declarations: [AnchorFactory, ValueKeyAlias],
      providers: [{ provide: 'source', useValue: false }],
    });
    const fixture = MockRender(
      '<ng-container #anchor anchorFactory><span enabledAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');
    expect(anchor.injector.get(other)).toBe(false);
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // The child aliases the module value. Only a plural lookup needs the factory.
    expect(ngMocks.get(child, enabled)).toBe(false);
    expect(ngMocks.findInstance(child, enabled)).toBe(false);
    expect(calls).toBe(0);
    expect(ngMocks.findInstances(child, enabled)).toEqual([
      false,
      true,
    ]);
    expect(calls).toBe(1);
    expect(reads).toBe(compiledReads);
  });

  it('leaves a container factory lazy when its forwarded key replaces an alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    @Directive({
      selector: '[replacementFactory]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: enabled, useExisting: 'source' },
        { provide: other, useValue: true },
        {
          provide: forwardRef(() => {
            reads += 1;
            return enabled;
          }),
          useFactory: () => {
            calls += 1;
            return true;
          },
        },
      ],
    })
    class ReplacementFactory {}

    @Directive({
      selector: '[replacementChild]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class ReplacementChild {}

    TestBed.configureTestingModule({
      declarations: [ReplacementFactory, ReplacementChild],
      providers: [{ provide: 'source', useValue: false }],
    });
    const fixture = MockRender(
      '<ng-container replacementFactory><span replacementChild></span></ng-container>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // The factory replaces only the container alias. The child still uses the module value.
    expect(ngMocks.get(child, enabled)).toBe(false);
    expect(ngMocks.findInstance(child, enabled)).toBe(false);
    expect(calls).toBe(0);
    expect(ngMocks.findInstances(child, enabled)).toEqual([
      false,
      true,
    ]);
    expect(calls).toBe(1);
    expect(reads).toBe(compiledReads);
  });

  it('leaves a container factory lazy when a forwarded key replaces another value with an alias', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    @Directive({
      selector: '[anchorFactory]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: enabled,
          useFactory: () => {
            calls += 1;
            return true;
          },
        },
        { provide: other, useValue: true },
        {
          provide: forwardRef(() => {
            reads += 1;
            return other;
          }),
          useExisting: 'source',
        },
      ],
    })
    class ExistingKeyFactory {}

    @Directive({
      selector: '[enabledAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: enabled, useExisting: 'source' }],
    })
    class ExistingKeyAlias {}

    TestBed.configureTestingModule({
      declarations: [ExistingKeyFactory, ExistingKeyAlias],
      providers: [{ provide: 'source', useValue: false }],
    });
    const fixture = MockRender(
      '<ng-container #anchor anchorFactory><span enabledAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;

    // Both aliases target the module value. Only a plural lookup needs the container factory.
    expect(ngMocks.get(child, enabled)).toBe(false);
    expect(calls).toBe(0);
    expect(anchor.injector.get(other)).toBe(false);
    expect(ngMocks.findInstance(child, enabled)).toBe(false);
    expect(calls).toBe(0);
    expect(ngMocks.findInstances(child, enabled)).toEqual([
      false,
      true,
    ]);
    expect(calls).toBe(1);
    expect(reads).toBe(compiledReads);
  });

  it('excludes an inherited alias while its container target is still forwarded', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const other = new InjectionToken<boolean>('other');
    let reads = 0;
    @Directive({
      selector: '[forwardedTarget]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: other, useValue: false },
        {
          provide: enabled,
          useExisting: forwardRef(() => {
            reads += 1;
            return 'source';
          }),
        },
      ],
    })
    class ForwardedTarget {}

    TestBed.configureTestingModule({
      declarations: [ForwardedTarget],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor forwardedTarget><span forwardedTarget></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    // Only the unrelated value has resolved on the container.
    expect(anchor.injector.get(other)).toBe(false);
    expect(child.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();

    expect(anchor.injector.get(enabled)).toBe(false);
    const resolved = reads;
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(resolved);
  });

  it('excludes an inherited container alias supplied by a provider list getter', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    const providers: Provider[] = [];
    let reads = 0;
    Object.defineProperty(providers, 0, {
      get: () => {
        reads += 1;
        return { provide: enabled, useExisting: 'source' };
      },
    });
    @Directive({
      selector: '[getterAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers,
    })
    class GetterAlias {}

    TestBed.configureTestingModule({
      declarations: [GetterAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor getterAlias><span getterAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    // The child resolves the module value before the container creates its alias.
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(ngMocks.get(child, enabled, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, enabled)).toEqual([false]);
    expect(reads).toBe(compiledReads);
  });

  it('excludes a forwarded container alias before and after the container resolves it', () => {
    const enabled = new InjectionToken<boolean>('enabled');
    let reads = 0;
    @Directive({
      selector: '[forwardedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        forwardRef(() => {
          reads += 1;
          return { provide: enabled, useExisting: 'source' };
        }),
      ],
    })
    class ForwardedAlias {}

    TestBed.configureTestingModule({
      declarations: [ForwardedAlias],
      providers: [
        { provide: 'source', useValue: false },
        { provide: enabled, useExisting: 'source' },
      ],
    });
    const fixture = MockRender(
      '<ng-container #anchor forwardedAlias><span forwardedAlias></span></ng-container>',
    );
    const anchor = ngMocks.reveal(fixture, '#anchor');
    const child = ngMocks.find(fixture, 'span');

    // Use the recipe that Angular registered without resolving the reference again.
    expect(child.injector.get(enabled)).toBe(false);
    const compiledReads = reads;
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(anchor.injector.get(enabled)).toBe(false);
    expect(
      ngMocks.findInstance(child, enabled, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(child, enabled)).toEqual([]);
    expect(reads).toBe(compiledReads);
  });
});
