import { CommonModule } from '@angular/common';
import {
  Directive,
  ElementRef,
  forwardRef,
  InjectionToken,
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
});
