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
const LINK = new InjectionToken<Service>('link');

@Directive({
  selector: '[parentAlias]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [Service, { provide: VALUE, useExisting: Service }],
})
class ParentAlias {}

describe('ng-mocks-find-instance-token:aliased-providers', () => {
  it('follows a forwarded recipe to a local service without creating the parent value', () => {
    let calls = 0;
    @Directive({
      selector: '[forwardedService]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        Service,
        forwardRef(() => ({
          provide: forwardRef(() => VALUE),
          useExisting: Service,
        })),
      ],
    })
    class ForwardedService {}

    TestBed.configureTestingModule({
      declarations: [ForwardedService],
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
    const fixture = MockRender('<span forwardedService></span>');
    const child = ngMocks.find(fixture, 'span');
    const local = child.injector.get(Service);

    expect(ngMocks.get(child, VALUE)).toBe(local);
    expect(ngMocks.findInstance(child, VALUE)).toBe(local);
    expect(calls).toBe(0);
  });

  it('keeps private view providers out of a public alias lookup', () => {
    @Component({
      selector: 'child-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: VALUE, useExisting: Service }],
      viewProviders: [Service],
    })
    class ChildAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ChildAliasComponent],
    });
    const fixture = MockRender(
      '<div parentAlias><child-alias></child-alias></div>',
    );
    const child = ngMocks.find(fixture, 'child-alias');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);

    // The element injector sees the private service. The public alias cannot.
    expect(child.injector.get(Service)).not.toBe(inherited);
    expect(child.injector.get(VALUE)).toBe(inherited);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
  });

  it('excludes a chain of local aliases to the same inherited instance', () => {
    @Directive({
      selector: '[childChain]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: LINK, useExisting: Service },
        { provide: VALUE, useExisting: LINK },
      ],
    })
    class ChildChain {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ChildChain],
    });
    const fixture = MockRender(
      '<div parentAlias><span childChain></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.providerTokens).toContain(LINK);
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

  it('excludes a forwarded alias target inherited from the parent', () => {
    let reads = 0;
    @Directive({
      selector: '[inheritedTarget]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: VALUE,
          useExisting: forwardRef(() => {
            reads += 1;
            return Service;
          }),
        },
      ],
    })
    class InheritedTarget {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, InheritedTarget],
    });
    const fixture = MockRender(
      '<div parentAlias><span inheritedTarget></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(VALUE)).toBe(inherited);
    const resolvedReads = reads;
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
    expect(reads).toBe(resolvedReads);
  });

  it('excludes an inherited alias when another local token has the same value', () => {
    const shared = new Service();
    @Directive({
      selector: '[sharedParent]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: Service, useValue: shared },
        { provide: VALUE, useExisting: Service },
      ],
    })
    class SharedParent {}

    @Directive({
      selector: '[sharedChild]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: LINK, useValue: shared },
        { provide: VALUE, useExisting: forwardRef(() => Service) },
      ],
    })
    class SharedChild {}

    TestBed.configureTestingModule({
      declarations: [SharedParent, SharedChild],
    });
    const fixture = MockRender(
      '<div sharedParent><span sharedChild></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    // Populate the unrelated local slot before resolving the inherited alias.
    expect(child.injector.get(LINK)).toBe(shared);
    expect(child.injector.get(VALUE)).toBe(shared);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([shared]);
    expect(ngMocks.get(child, LINK)).toBe(shared);
  });

  it('excludes a forwarded alias through a local link to the parent', () => {
    @Directive({
      selector: '[forwardedChain]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: LINK, useExisting: Service },
        { provide: VALUE, useExisting: forwardRef(() => LINK) },
      ],
    })
    class ForwardedChain {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ForwardedChain],
    });
    const fixture = MockRender(
      '<div parentAlias><span forwardedChain></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(LINK)).toBe(inherited);
    expect(child.injector.get(VALUE)).toBe(inherited);
    expect(ngMocks.findInstances(child, VALUE)).toEqual([]);
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
  });

  it('honors a forwarded alias that replaces a direct registration', () => {
    let reads = 0;
    @Directive({
      selector: '[forwardedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: VALUE, useValue: new Service() },
        {
          provide: forwardRef(() => {
            reads += 1;
            return VALUE;
          }),
          useExisting: Service,
        },
      ],
    })
    class ForwardedAlias {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ForwardedAlias],
    });
    const fixture = MockRender(
      '<div parentAlias><span forwardedAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(VALUE)).toBe(inherited);
    const compiledReads = reads;
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
    expect(reads).toBe(compiledReads);
  });

  it('honors the forwarded alias when the child also provides an unrelated token', () => {
    const link = new Service();
    @Directive({
      selector: '[mixedAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: LINK, useValue: link },
        { provide: VALUE, useValue: new Service() },
        { provide: forwardRef(() => VALUE), useExisting: Service },
      ],
    })
    class MixedAlias {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, MixedAlias],
    });
    const fixture = MockRender(
      '<div parentAlias><span mixedAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(VALUE)).toBe(inherited);
    expect(child.injector.get(LINK)).toBe(link);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
    expect(ngMocks.get(child, LINK)).toBe(link);
  });

  it('excludes an inherited alias without resolving the forwarded recipe again', () => {
    let reads = 0;
    @Directive({
      selector: '[forwardedRecipe]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        forwardRef(() => {
          reads += 1;
          return { provide: VALUE, useExisting: Service };
        }),
      ],
    })
    class ForwardedRecipe {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, ForwardedRecipe],
    });
    const fixture = MockRender(
      '<div parentAlias><span forwardedRecipe></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(VALUE)).toBe(inherited);
    const compiledReads = reads;
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
    expect(reads).toBe(compiledReads);
  });

  it('honors an alias that replaces a value without reading the token getter again', () => {
    let reads = 0;
    @Directive({
      selector: '[getterAlias]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        { provide: VALUE, useValue: new Service() },
        {
          get provide() {
            reads += 1;
            return VALUE;
          },
          useExisting: Service,
        },
      ],
    })
    class GetterAlias {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, GetterAlias],
    });
    const fixture = MockRender(
      '<div parentAlias><span getterAlias></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(VALUE)).toBe(inherited);
    const compiledReads = reads;
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
    expect(reads).toBe(compiledReads);
  });

  it('does not assign a forwarded replacement to a different token behind a getter', () => {
    const link = new Service();
    @Directive({
      selector: '[mixedKeys]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          get provide() {
            return VALUE;
          },
          useExisting: Service,
        },
        { provide: LINK, useValue: new Service() },
        { provide: forwardRef(() => LINK), useValue: link },
      ],
    })
    class MixedKeys {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, MixedKeys],
    });
    const fixture = MockRender(
      '<div parentAlias><span mixedKeys></span></div>',
    );
    const child = ngMocks.find(fixture, 'span');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(VALUE)).toBe(inherited);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.get(child, LINK)).toBe(link);
  });

  it('honors a forwarded view alias that shadows a public value', () => {
    @Component({
      selector: 'private-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [{ provide: VALUE, useValue: new Service() }],
      viewProviders: [
        { provide: forwardRef(() => VALUE), useExisting: Service },
      ],
    })
    class PrivateAliasComponent {}

    TestBed.configureTestingModule({
      declarations: [ParentAlias, PrivateAliasComponent],
    });
    const fixture = MockRender(
      '<div parentAlias><private-alias></private-alias></div>',
    );
    const child = ngMocks.find(fixture, 'private-alias');
    const inherited = ngMocks
      .find(fixture, 'div')
      .injector.get(VALUE);
    expect(child.injector.get(VALUE)).toBe(inherited);
    expect(ngMocks.get(child, VALUE, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(fixture, VALUE)).toEqual([
      inherited,
    ]);
  });
});
