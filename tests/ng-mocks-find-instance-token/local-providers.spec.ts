import { CommonModule, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  Directive,
  ElementRef,
  forwardRef,
  InjectionToken,
  Injector,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

class Service {}
const VALUE = new InjectionToken<object>('value');

@Directive({
  selector: '[emptyService]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [{ provide: Service, useValue: undefined }],
})
class EmptyService {}

describe('ng-mocks-find-instance-token:local-providers', () => {
  it('excludes a local alias that resolves to an inherited instance', () => {
    @Directive({
      selector: '[parentAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [Service, { provide: VALUE, useExisting: Service }],
    })
    class ParentAlias {}

    @Directive({
      selector: '[childAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: VALUE, useExisting: Service }],
    })
    class ChildAlias {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ChildAlias],
    });
    const fixture = MockRender(
      '<div parentAlias><span childAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const instance = ngMocks.find(fixture, 'div').injector.get(VALUE);
    expect(child.providerTokens).toContain(VALUE);
    expect(child.injector.get(VALUE)).toBe(instance);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(child, VALUE, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([instance]);
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
  });

  describe('lazy parent factory', () => {
    let calls = 0;

    beforeEach(() => {
      calls = 0;
    });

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

    @Directive({
      selector: '[localChild]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: VALUE, useValue: new Service() }],
    })
    class LocalChild {}

    @Component({
      selector: 'lazy-projection-host',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template:
        '<section lazyParent><ng-content></ng-content></section>',
      providers: [Service, { provide: VALUE, useExisting: Service }],
    })
    class ProjectionHost {}

    @Directive({
      selector: '[projectedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: VALUE, useExisting: Service }],
    })
    class ProjectedAlias {}

    @Directive({
      selector: '[serviceOnly]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [Service],
    })
    class ServiceOnly {}

    it('keeps a forwarded value local before and after another alias resolves', () => {
      const local = new Service();
      const link = new InjectionToken<Service>('link');
      @Directive({
        selector: '[forwardedValue]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          forwardRef(() => ({ provide: VALUE, useValue: local })),
          { provide: link, useExisting: Service },
          Service,
        ],
      })
      class ForwardedValue {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedValue],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedValue></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');

      expect(ngMocks.get(child, VALUE)).toBe(local);
      expect(calls).toBe(0);
      expect(child.injector.get(link)).toBe(
        child.injector.get(Service),
      );
      expect(ngMocks.get(child, VALUE)).toBe(local);
      expect(calls).toBe(0);
    });

    it('keeps a local alias to ElementRef without resolving the parent factory', () => {
      @Directive({
        selector: '[localElement]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [{ provide: VALUE, useExisting: ElementRef }],
      })
      class LocalElement {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, LocalElement],
      });
      const fixture = MockRender(
        '<div lazyParent><span localElement></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(VALUE);
      expect(instance instanceof ElementRef).toBe(true);
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(calls).toBe(0);
    });

    it('keeps a forwarded alias to ElementRef without repeating the reference or resolving the parent', () => {
      let reads = 0;
      @Directive({
        selector: '[forwardedElement]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          {
            provide: VALUE,
            useExisting: forwardRef(() => {
              reads += 1;
              return ElementRef;
            }),
          },
        ],
      })
      class ForwardedElement {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedElement],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedElement></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(VALUE);
      const compiledReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('keeps a forwarded alias to the local Injector without resolving the parent', () => {
      @Directive({
        selector: '[forwardedInjector]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: VALUE, useExisting: forwardRef(() => Injector) },
        ],
      })
      class ForwardedInjector {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedInjector],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedInjector></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(VALUE);
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(calls).toBe(0);
    });

    it('keeps a forwarded alias to the local ViewContainerRef without resolving the parent', () => {
      let reads = 0;
      @Directive({
        selector: '[forwardedContainer]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          {
            provide: VALUE,
            useExisting: forwardRef(() => {
              reads += 1;
              return ViewContainerRef;
            }),
          },
        ],
      })
      class ForwardedContainer {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedContainer],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedContainer></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(VALUE);
      const compiledReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('keeps a forwarded alias to the local TemplateRef without resolving the parent', () => {
      @Directive({
        selector: '[forwardedTemplate]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          {
            provide: VALUE,
            useExisting: forwardRef(() => TemplateRef),
          },
        ],
      })
      class ForwardedTemplate {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedTemplate],
      });
      const fixture = MockRender(
        '<div lazyParent><ng-template #body forwardedTemplate></ng-template></div>',
      );
      const anchor = ngMocks.reveal(fixture, '#body');
      const instance = anchor.injector.get(VALUE);
      expect(ngMocks.get(anchor, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(anchor, VALUE)).toEqual([
        instance,
      ]);
      expect(calls).toBe(0);
    });

    it('excludes a forwarded alias to an ElementRef supplied by the parent', () => {
      @Directive({
        selector: '[parentElement]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: Service, useExisting: ElementRef },
          { provide: VALUE, useExisting: Service },
        ],
      })
      class ParentElement {}

      @Directive({
        selector: '[childElement]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: VALUE, useExisting: forwardRef(() => Service) },
        ],
      })
      class ChildElement {}

      TestBed.configureTestingModule({
        declarations: [ParentElement, ChildElement],
      });
      const fixture = MockRender(
        '<div parentElement><span childElement></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = ngMocks
        .find(fixture, 'div')
        .injector.get(VALUE);
      expect(child.injector.get(VALUE)).toBe(instance);
      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    });

    it('includes the native element reference of a structural parent', () => {
      TestBed.configureTestingModule({ declarations: [ServiceOnly] });
      const fixture = MockRender(
        '<ng-container serviceOnly><span></span></ng-container>',
      );
      const child = ngMocks.find(fixture, 'span');
      const references = ngMocks.findInstances(child, ElementRef);

      // Angular creates these references without listing them in providerTokens.
      expect(references.length).toBe(2);
      expect(references[0].nativeElement).toBe(child.nativeElement);
      expect(references[1].nativeElement.nodeName).toBe('#comment');
    });

    it('includes the native element reference of a separate insertion outlet', () => {
      TestBed.configureTestingModule({ imports: [CommonModule] });
      const fixture = MockRender(`
        <ng-template #body><span></span></ng-template>
        <ng-container [ngTemplateOutlet]="body"></ng-container>
      `);
      const child = ngMocks.find(fixture, 'span');
      const references = ngMocks.findInstances(child, ElementRef);

      expect(references.length).toBe(2);
      expect(references[0].nativeElement).toBe(child.nativeElement);
      expect(references[1].nativeElement.nodeName).toBe('#comment');
    });

    it('ignores a matching alias target on a separate insertion outlet', () => {
      TestBed.configureTestingModule({
        declarations: [ServiceOnly, ProjectedAlias],
        imports: [CommonModule],
        providers: [
          Service,
          { provide: VALUE, useExisting: Service },
        ],
      });
      const fixture = MockRender(`
        <ng-template #body><span projectedAlias></span></ng-template>
        <ng-container serviceOnly [ngTemplateOutlet]="body"></ng-container>
      `);
      const child = ngMocks.find(fixture, 'span');
      const inherited = ngMocks.get(Service);

      // The outlet has its own service. The template still aliases the root instance.
      expect(child.injector.get(VALUE)).toBe(inherited);
      expect(ngMocks.get(child, Service)).not.toBe(inherited);
      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(
        ngMocks.findInstance(child, VALUE, undefined),
      ).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    });

    it('keeps an alias to a service supplied beside the template declaration', () => {
      TestBed.configureTestingModule({
        declarations: [ServiceOnly, ProjectedAlias],
        imports: [CommonModule],
        providers: [
          Service,
          { provide: VALUE, useExisting: Service },
        ],
      });
      const fixture = MockRender(`
        <section serviceOnly>
          <ng-template #body><span projectedAlias></span></ng-template>
        </section>
        <ng-container [ngTemplateOutlet]="body"></ng-container>
      `);
      const child = ngMocks.find(fixture, 'span');
      const local = ngMocks
        .find(fixture, 'section')
        .injector.get(Service);

      expect(child.injector.get(VALUE)).toBe(local);
      expect(local).not.toBe(ngMocks.get(Service));
      expect(ngMocks.get(child, VALUE)).toBe(local);
      expect(ngMocks.findInstance(child, VALUE)).toBe(local);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([local]);
    });

    it('keeps inherited tokens on the declaration side of a template outlet', () => {
      TestBed.configureTestingModule({
        declarations: [LazyParent, ProjectedAlias],
        imports: [CommonModule],
        providers: [
          Service,
          { provide: VALUE, useExisting: Service },
        ],
      });
      const fixture = MockRender(`
        <ng-template #body><span></span><i projectedAlias></i></ng-template>
        <section lazyParent><ng-container [ngTemplateOutlet]="body"></ng-container></section>
      `);
      const child = ngMocks.find(fixture, 'span');
      const alias = ngMocks.find(fixture, 'i');
      const inherited = fixture.debugElement.injector.get(VALUE);

      // The outlet renders the view but the template supplies its injection context.
      expect(child.injector.get(VALUE)).toBe(inherited);
      expect(alias.injector.get(VALUE)).toBe(inherited);
      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(
        ngMocks.findInstance(alias, VALUE, undefined),
      ).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
      expect(ngMocks.findInstances(alias, VALUE)).toEqual([]);
      expect(calls).toBe(0);

      // The outlet directive itself remains available through the structural parent.
      const outlet = ngMocks.get(child, NgTemplateOutlet);
      expect(ngMocks.findInstance(alias, NgTemplateOutlet)).toBe(
        outlet,
      );
      expect(ngMocks.findInstances(child, NgTemplateOutlet)).toEqual([
        outlet,
      ]);

      const wrapper = ngMocks.find(fixture, 'section');
      expect(ngMocks.get(wrapper, VALUE)).not.toBe(inherited);
      expect(calls).toBe(1);
    });

    it('uses the template declaration when the outlet is an element', () => {
      TestBed.configureTestingModule({
        declarations: [LazyParent, ProjectedAlias],
        imports: [CommonModule],
        providers: [
          Service,
          { provide: VALUE, useExisting: Service },
        ],
      });
      const fixture = MockRender(`
        <ng-template #body><span projectedAlias></span></ng-template>
        <section lazyParent><b [ngTemplateOutlet]="body"></b></section>
      `);
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(ngMocks.get(Service));
      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
      expect(calls).toBe(0);
    });

    it('keeps the outlet ancestor lazy when an embedded root inherits a service', () => {
      TestBed.configureTestingModule({
        declarations: [LazyParent],
        imports: [CommonModule],
        providers: [Service],
      }).overrideDirective(LazyParent, {
        set: {
          providers: [
            {
              provide: Service,
              useFactory: () => {
                calls += 1;
                return new Service();
              },
            },
          ],
        },
      });
      const fixture = MockRender(`
        <ng-template #body><span></span></ng-template>
        <section lazyParent><ng-container [ngTemplateOutlet]="body"></ng-container></section>
      `);
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(Service)).toBe(ngMocks.get(Service));
      expect(ngMocks.get(child, Service, undefined)).toBeUndefined();
      expect(
        ngMocks.findInstance(child, Service, undefined),
      ).toBeUndefined();
      expect(ngMocks.findInstances(child, Service)).toEqual([]);
      expect(calls).toBe(0);

      const wrapper = ngMocks.find(fixture, 'section');
      expect(ngMocks.get(wrapper, Service)).not.toBe(
        ngMocks.get(Service),
      );
      expect(calls).toBe(1);
    });

    it('does not probe the rendered wrapper for an inherited token on projected content', () => {
      TestBed.configureTestingModule({
        declarations: [LazyParent, ProjectionHost],
      });
      const fixture = MockRender(
        '<lazy-projection-host><span></span></lazy-projection-host>',
      );
      const child = ngMocks.find(fixture, 'span');
      const host = ngMocks.find(fixture, ProjectionHost);
      const wrapper = ngMocks.find(fixture, 'section');

      // The section owns the rendered content. The projected child inherits from the host.
      expect(child.nativeElement.parentNode).toBe(
        wrapper.nativeElement,
      );
      expect(child.injector.get(VALUE)).toBe(
        host.injector.get(VALUE),
      );
      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(
        ngMocks.findInstance(child, VALUE, undefined),
      ).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
      expect(calls).toBe(0);

      expect(ngMocks.get(wrapper, VALUE)).not.toBe(
        child.injector.get(VALUE),
      );
      expect(calls).toBe(1);
    });

    it('compares a projected alias with its declaration parent', () => {
      TestBed.configureTestingModule({
        declarations: [LazyParent, ProjectionHost, ProjectedAlias],
      });
      const fixture = MockRender(
        '<lazy-projection-host><span projectedAlias></span></lazy-projection-host>',
      );
      const child = ngMocks.find(fixture, 'span');
      const host = ngMocks.find(fixture, ProjectionHost);
      expect(child.providerTokens).toContain(VALUE);
      expect(child.injector.get(VALUE)).toBe(
        host.injector.get(VALUE),
      );
      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
      expect(calls).toBe(0);
    });

    it('skips private host providers for projected children and their aliases', () => {
      TestBed.configureTestingModule({
        declarations: [ProjectionHost, ProjectedAlias],
        providers: [
          Service,
          { provide: VALUE, useExisting: Service },
        ],
      }).overrideComponent(ProjectionHost, {
        set: {
          template: '<section><ng-content></ng-content></section>',
          providers: [],
          viewProviders: [
            {
              provide: VALUE,
              useFactory: () => {
                calls += 1;
                return new Service();
              },
            },
          ],
        },
      });
      const fixture = MockRender(
        '<lazy-projection-host><span></span><i projectedAlias></i></lazy-projection-host>',
      );
      const child = ngMocks.find(fixture, 'span');
      const alias = ngMocks.find(fixture, 'i');
      const inherited = fixture.debugElement.injector.get(VALUE);
      expect(child.injector.get(VALUE)).toBe(inherited);
      expect(alias.injector.get(VALUE)).toBe(inherited);
      expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
      expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
      expect(ngMocks.get(alias, VALUE, undefined)).toBeUndefined();
      expect(ngMocks.findInstances(alias, VALUE)).toEqual([]);
      expect(calls).toBe(0);

      const host = ngMocks.find(fixture, ProjectionHost);
      expect(ngMocks.get(host, VALUE)).not.toBe(inherited);
      expect(calls).toBe(1);
    });

    it('keeps a projected alias that only matches the rendered wrapper', () => {
      TestBed.configureTestingModule({
        declarations: [ProjectionHost, ProjectedAlias],
      }).overrideComponent(ProjectionHost, {
        set: {
          template:
            '<section projectedAlias><ng-content></ng-content></section>',
          providers: [
            Service,
            { provide: VALUE, useValue: new Service() },
          ],
        },
      });
      const fixture = MockRender(
        '<lazy-projection-host><span projectedAlias></span></lazy-projection-host>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(VALUE);
      expect(instance).toBe(
        ngMocks.find(fixture, 'section').injector.get(VALUE),
      );
      expect(instance).not.toBe(
        ngMocks.find(fixture, ProjectionHost).injector.get(VALUE),
      );
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
    });

    it('leaves the parent factory lazy when the child provides its own object', () => {
      TestBed.configureTestingModule({
        declarations: [LazyParent, LocalChild],
      });
      const fixture = MockRender(
        '<div lazyParent><span localChild></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(VALUE);
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(calls).toBe(0);
    });

    it('uses a forwarded child token without resolving it again', () => {
      let reads = 0;
      const instance = new Service();
      @Directive({
        selector: '[forwardedChild]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          Service,
          {
            provide: forwardRef(() => {
              reads += 1;
              return VALUE;
            }),
            useValue: instance,
          },
        ],
      })
      class ForwardedChild {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedChild],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedChild></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(instance);
      // Angular already resolved the reference when it registered the provider.
      const compiledReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('keeps a local value when another token comes from a getter', () => {
      let reads = 0;
      const instance = new Service();
      const recipe = {
        get provide() {
          reads += 1;
          return Service;
        },
        get ɵproviders() {
          reads += 1;
          return undefined;
        },
        useClass: Service,
      };
      @Directive({
        selector: '[getterToken]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [{ provide: VALUE, useValue: instance }, recipe],
      })
      class GetterToken {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, GetterToken],
      });
      const fixture = MockRender(
        '<div lazyParent><span getterToken></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(instance);
      const compiledReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('keeps the parent lazy when another child provider is replaced beside a token getter', () => {
      let reads = 0;
      const instance = new Service();
      @Directive({
        selector: '[getterChild]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          {
            get provide() {
              reads += 1;
              return VALUE;
            },
            useValue: instance,
          },
          { provide: Service, useClass: Service },
          { provide: Service, useValue: instance },
        ],
      })
      class GetterChild {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, GetterChild],
      });
      const fixture = MockRender(
        '<div lazyParent><span getterChild></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(instance);
      const compiledReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(ngMocks.get(child, Service)).toBe(instance);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('keeps the parent lazy when a replacement separates two forwarded keys', () => {
      const instance = new Service();
      let reads = 0;
      @Directive({
        selector: '[forwardedKeys]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: 'extra', useValue: 'first' },
          { provide: forwardRef(() => Service), useValue: instance },
          { provide: 'extra', useValue: 'second' },
          {
            provide: forwardRef(() => {
              reads += 1;
              return VALUE;
            }),
            useExisting: Service,
          },
        ],
      })
      class ForwardedKeys {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedKeys],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedKeys></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(instance);
      const compiledReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(ngMocks.get<string>(child, 'extra')).toBe('second');
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('keeps distinct forwarded registrations local without resolving them again', () => {
      let reads = 0;
      const instance = new Service();
      @Directive({
        selector: '[forwardedTokens]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: forwardRef(() => Service), useValue: instance },
          {
            provide: forwardRef(() => {
              reads += 1;
              return VALUE;
            }),
            useExisting: Service,
          },
        ],
      })
      class ForwardedTokens {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedTokens],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedTokens></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(instance);
      const compiledReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('uses a forwarded child value that replaces an alias', () => {
      const instance = new Service();
      @Directive({
        selector: '[forwardedValue]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: VALUE, useExisting: Service },
          { provide: forwardRef(() => VALUE), useValue: instance },
        ],
      })
      class ForwardedValue {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedValue],
        providers: [Service],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedValue></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(child.injector.get(VALUE)).toBe(instance);
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(calls).toBe(0);
    });

    it('does not interpret static fields on a class provider as alias metadata', () => {
      class ChildService {
        public static useExisting = Service;
      }

      @Directive({
        selector: '[classAlias]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          ChildService,
          { provide: VALUE, useExisting: ChildService },
        ],
      })
      class ClassAlias {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ClassAlias],
      });
      const fixture = MockRender(
        '<div lazyParent><span classAlias></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(ChildService);
      expect(child.injector.get(VALUE)).toBe(instance);
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(calls).toBe(0);
    });

    it('uses an alias to a child service without creating the parent value', () => {
      @Directive({
        selector: '[localAlias]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          Service,
          { provide: VALUE, useExisting: Service },
        ],
      })
      class LocalAlias {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, LocalAlias],
      });
      const fixture = MockRender(
        '<div lazyParent><span localAlias></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(Service);
      expect(child.injector.get(VALUE)).toBe(instance);
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(calls).toBe(0);
    });

    it('keeps a forwarded alias target local without resolving it again', () => {
      let reads = 0;
      @Directive({
        selector: '[localTarget]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          Service,
          {
            provide: VALUE,
            useExisting: forwardRef(() => {
              reads += 1;
              return Service;
            }),
          },
        ],
      })
      class LocalTarget {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, LocalTarget],
      });
      const fixture = MockRender(
        '<div lazyParent><span localTarget></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(Service);
      expect(child.injector.get(VALUE)).toBe(instance);
      const resolvedReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(reads).toBe(resolvedReads);
      expect(calls).toBe(0);
    });

    it('recognizes a local class without reading the alias getter again', () => {
      let reads = 0;
      const link = new InjectionToken<Service>('link');
      @Directive({
        selector: '[aliasGetter]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: link, useClass: Service },
          {
            provide: VALUE,
            get useExisting() {
              reads += 1;
              return link;
            },
          },
        ],
      })
      class AliasGetter {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, AliasGetter],
      });
      const fixture = MockRender(
        '<div lazyParent><span aliasGetter></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(link);
      expect(child.injector.get(VALUE)).toBe(instance);
      const resolvedReads = reads;
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(reads).toBe(resolvedReads);
      expect(calls).toBe(0);
    });

    it('recognizes a forwarded alias to the directive on the same node', () => {
      @Directive({
        selector: '[selfAlias]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          {
            provide: VALUE,
            useExisting: forwardRef(() => SelfAlias),
          },
        ],
      })
      class SelfAlias {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, SelfAlias],
      });
      const fixture = MockRender(
        '<div lazyParent><span selfAlias></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const directive = child.injector.get(SelfAlias);
      expect(child.injector.get(VALUE)).toBe(directive);
      expect(ngMocks.get(child, VALUE)).toBe(directive);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([
        directive,
      ]);
      expect(calls).toBe(0);
    });

    it('keeps a multi alias array local even when the service is inherited', () => {
      @Directive({
        selector: '[multiAlias]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: VALUE, multi: true, useExisting: Service },
        ],
      })
      class MultiAlias {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, MultiAlias],
        providers: [Service],
      });
      const fixture = MockRender(
        '<div lazyParent><span multiAlias></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const values = child.injector.get(VALUE);
      expect(values).toEqual([ngMocks.get(Service)]);
      expect(ngMocks.get(child, VALUE)).toBe(values);
      expect(ngMocks.findInstance(child, VALUE)).toBe(values);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([values]);
      expect(calls).toBe(0);
    });

    it('keeps a forwarded alias to a local multi array on the child', () => {
      const services = new InjectionToken<Service[]>('services');
      @Directive({
        selector: '[forwardedMulti]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: services, multi: true, useExisting: Service },
          { provide: VALUE, useExisting: forwardRef(() => services) },
        ],
      })
      class ForwardedMulti {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedMulti],
        providers: [Service],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedMulti></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const values = child.injector.get(services);
      expect(values[0]).toBe(ngMocks.get(Service));
      expect(child.injector.get(VALUE)).toBe(values);
      expect(ngMocks.get(child, VALUE)).toBe(values);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([values]);
      expect(calls).toBe(0);
    });

    it('keeps a multi alias local without reading its multi getter again', () => {
      let reads = 0;
      @Directive({
        selector: '[multiGetter]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          {
            provide: VALUE,
            get multi() {
              reads += 1;
              return true;
            },
            useExisting: Service,
          },
        ],
      })
      class MultiGetter {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, MultiGetter],
        providers: [Service],
      });
      const fixture = MockRender(
        '<div lazyParent><span multiGetter></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const values = child.injector.get(VALUE);
      const compiledReads = reads;
      expect(values).toEqual([ngMocks.get(Service)]);
      expect(ngMocks.get(child, VALUE)).toBe(values);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([values]);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('keeps a forwarded multi alias local without reading its multi getter again', () => {
      const services = new InjectionToken<Service[]>('services');
      let reads = 0;
      @Directive({
        selector: '[forwardedMultiGetter]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          {
            provide: services,
            get multi() {
              reads += 1;
              return true;
            },
            useExisting: Service,
          },
          { provide: VALUE, useExisting: forwardRef(() => services) },
        ],
      })
      class ForwardedMultiGetter {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ForwardedMultiGetter],
        providers: [Service],
      });
      const fixture = MockRender(
        '<div lazyParent><span forwardedMultiGetter></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const values = child.injector.get(services);
      const compiledReads = reads;
      expect(values).toEqual([ngMocks.get(Service)]);
      expect(ngMocks.get(child, VALUE)).toBe(values);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([values]);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('keeps an array local when the entire multi provider is forwarded', () => {
      let reads = 0;
      @Directive({
        selector: '[multiRecipe]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          forwardRef(() => {
            reads += 1;
            return {
              provide: VALUE,
              multi: true,
              useExisting: Service,
            };
          }),
        ],
      })
      class MultiRecipe {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, MultiRecipe],
        providers: [Service],
      });
      const fixture = MockRender(
        '<div lazyParent><span multiRecipe></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const values = child.injector.get(VALUE);
      const compiledReads = reads;
      expect(values).toEqual([ngMocks.get(Service)]);
      expect(ngMocks.get(child, VALUE)).toBe(values);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([values]);
      expect(reads).toBe(compiledReads);
      expect(calls).toBe(0);
    });

    it('uses the child class without creating the parent value', () => {
      @Directive({
        selector: '[classChild]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [{ provide: VALUE, useClass: Service }],
      })
      class ClassChild {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, ClassChild],
      });
      const fixture = MockRender(
        '<div lazyParent><span classChild></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(VALUE);
      expect(instance instanceof Service).toBe(true);
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(calls).toBe(0);
    });

    it('uses the child factory without creating the parent value', () => {
      @Directive({
        selector: '[factoryChild]',
        ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
        providers: [
          { provide: VALUE, useFactory: () => new Service() },
        ],
      })
      class FactoryChild {}

      TestBed.configureTestingModule({
        declarations: [LazyParent, FactoryChild],
      });
      const fixture = MockRender(
        '<div lazyParent><span factoryChild></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      const instance = child.injector.get(VALUE);
      expect(instance instanceof Service).toBe(true);
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(calls).toBe(0);
    });

    it('uses the overridden child value without creating the parent value', () => {
      const instance = new Service();
      TestBed.configureTestingModule({
        declarations: [LazyParent, LocalChild],
      }).overrideDirective(LocalChild, {
        set: { providers: [{ provide: VALUE, useValue: instance }] },
      });
      const fixture = MockRender(
        '<div lazyParent><span localChild></span></div>',
      );
      const child = ngMocks.find(fixture, 'span');
      expect(ngMocks.get(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstance(child, VALUE)).toBe(instance);
      expect(ngMocks.findInstances(child, VALUE)).toEqual([instance]);
      expect(calls).toBe(0);
    });
  });

  it('preserves an undefined class provider on the element that declares it', () => {
    TestBed.configureTestingModule({ declarations: [EmptyService] });
    const fixture = MockRender('<div emptyService></div>');
    const element = ngMocks.find(fixture, 'div');
    expect(element.injector.get(Service, 'missing')).toBeUndefined();
    expect(ngMocks.get(element, Service, 'missing')).toBeUndefined();
    expect(
      ngMocks.findInstance(element, Service, 'missing'),
    ).toBeUndefined();
    const instances = ngMocks.findInstances(fixture, Service);
    expect(instances.length).toBe(1);
    expect(instances[0]).toBeUndefined();
  });

  it('omits an inherited undefined class provider from a child lookup', () => {
    TestBed.configureTestingModule({ declarations: [EmptyService] });
    const fixture = MockRender(
      '<div emptyService><span></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    expect(child.injector.get(Service, 'missing')).toBeUndefined();
    expect(child.providerTokens).not.toContain(Service);
    expect(ngMocks.get(child, Service, 'missing')).toBe('missing');
    expect(ngMocks.findInstance(child, Service, 'missing')).toBe(
      'missing',
    );
    expect(ngMocks.findInstances(child, Service)).toEqual([]);
  });

  it('finds an undefined module class provider once at the fixture root', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: Service, useValue: undefined }],
    });
    const fixture = MockRender('<span></span>');
    expect(
      fixture.debugElement.injector.get(Service, 'missing'),
    ).toBeUndefined();
    expect(ngMocks.get(Service)).toBeUndefined();
    expect(
      ngMocks.findInstance(fixture, Service, 'missing'),
    ).toBeUndefined();
    const instances = ngMocks.findInstances(fixture, Service);
    expect(instances.length).toBe(1);
    expect(instances[0]).toBeUndefined();
  });
});
