import {
  DebugElement,
  Directive,
  Injector,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NG_VALUE_ACCESSOR, NgControl } from '@angular/forms';
import { EventManager } from '@angular/platform-browser';

import coreDefineProperty from '../../common/core.define-property';
import { installViewEngineAccessors } from '../../common/ng-mocks-form-declarations';
import { rememberRendererEvent } from '../../common/ng-mocks-form-listeners';
import helperDefinePropertyDescriptor from '../../mock-service/helper.define-property-descriptor';

import { hasFormListener } from './func.is-native-control';

@Directive({
  selector: 'input[customControl]',
  standalone: false,
  host: { '(input)': 'change()' },
})
class CustomControl {
  public change(): void {}
}

describe('hasFormListener', () => {
  type RemoveListener = ReturnType<EventManager['addEventListener']>;
  it('observes a View Engine service injected alongside NgControl', () => {
    // The root compiler uses Ivy. View Engine records constructor dependencies on the element.
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    class Accessor {
      public remove = manager.addEventListener(
        node.nativeElement,
        'input',
        () => undefined,
      );
      public registerOnChange(): void {}
      public writeValue(): void {}
    }
    const service = { token: Accessor, value: Accessor };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      service: {
        parent: elDef,
        flags: 512 | 4096,
        provider: service,
      },
      directive: {
        parent: elDef,
        flags: 0,
        provider: {
          token: CustomControl,
          deps: [{ token: NgControl }, { token: Accessor }],
        },
      },
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const direct = new service.value();
    expect(hasFormListener(node, ['input'], direct)).toBe(true);
    direct.remove();
    expect(hasFormListener(node, ['input'], direct)).toBe(false);
    // Another embedded view can still request the lazy service.
    const next = new service.value();
    expect(hasFormListener(node, ['input'], next)).toBe(true);
    next.remove();
    TestBed.resetTestingModule();
    expect(service.value).toBe(Accessor);
  });

  it('observes both View Engine services when a private key shadows a public one', () => {
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    class Accessor {
      public remove = manager.addEventListener(
        node.nativeElement,
        'input',
        () => undefined,
      );
    }
    const regular = { token: Accessor, value: Accessor };
    const privateService = { token: Accessor, value: Accessor };
    const inherited = { token: Accessor, value: Accessor };
    const elDef = {
      element: { publicProviders: {}, allProviders: {} },
    };
    elDef.element.publicProviders = {
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
      service: { parent: elDef, flags: 512, provider: regular },
    };
    elDef.element.allProviders = {
      service: {
        parent: elDef,
        flags: 512 | 8192,
        provider: privateService,
      },
      other: { parent: {}, flags: 512, provider: inherited },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const first = new regular.value();
    const second = new privateService.value();
    expect(hasFormListener(node, ['input'], first)).toBe(true);
    expect(hasFormListener(node, ['input'], second)).toBe(true);
    expect(inherited.value).toBe(Accessor);
    first.remove();
    second.remove();
  });

  it('observes local services used by a View Engine accessor alias', () => {
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    class Accessor {
      public remove = manager.addEventListener(
        node.nativeElement,
        'input',
        () => undefined,
      );
    }
    const service = { token: Accessor, value: Accessor };
    const factory = { token: 'factory', value: () => new Accessor() };
    const provider = {
      token: NG_VALUE_ACCESSOR,
      value: (accessor: Accessor) => [accessor],
      deps: [{ token: Accessor }, { token: 'alias' }],
    };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      service: { parent: elDef, flags: 512, provider: service },
      alias: {
        parent: elDef,
        flags: 2048,
        provider: { token: 'alias', deps: [{ token: 'factory' }] },
      },
      factory: { parent: elDef, flags: 1024, provider: factory },
      accessors: { parent: elDef, flags: 1024, provider },
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const [alias] = provider.value(new service.value());
    const direct = factory.value();
    expect(hasFormListener(node, ['input'], alias)).toBe(true);
    expect(hasFormListener(node, ['input'], direct)).toBe(true);
    alias.remove();
    direct.remove();
    expect(hasFormListener(node, ['input'], alias)).toBe(false);
    expect(hasFormListener(node, ['input'], direct)).toBe(false);
  });

  it('observes a lazy View Engine accessor factory once across repeated elements until reset', () => {
    // View Engine shares the provider definition across copies of an embedded view.
    // Without an NgControl, the accessor factory can stay lazy until teardown.
    let calls = 0;
    const create = () => {
      calls += 1;
      return [];
    };
    const provider = { token: NG_VALUE_ACCESSOR, value: create };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      accessors: { parent: elDef, flags: 1024 | 4096, provider },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const first = Object.create(prototype);
    first._debugContext = { elDef };
    first.nativeElement = document.createElement('input');
    const observed = provider.value;
    expect(observed).not.toBe(create);

    const second = Object.create(prototype);
    second._debugContext = { elDef };
    second.nativeElement = document.createElement('input');
    expect(provider.value).toBe(observed);

    TestBed.resetTestingModule();
    expect(provider.value).toBe(create);
    expect(calls).toBe(0);
  });

  it('distinguishes a View Engine factory result from its resolved dependencies', () => {
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    const create = (existing: object) =>
      [
        existing,
        {
          remove: manager.addEventListener(
            node.nativeElement,
            'blur',
            () => undefined,
          ),
        },
      ] as const;
    const provider = { token: NG_VALUE_ACCESSOR, value: create };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      accessors: { parent: elDef, flags: 1024, provider },
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const [existing, accessor] = provider.value({});
    expect(provider.value).toBe(create);
    expect(hasFormListener(node, ['blur'], existing)).toBe(false);
    expect(hasFormListener(node, ['blur'], accessor)).toBe(true);
    accessor.remove();
    expect(hasFormListener(node, ['blur'], accessor)).toBe(false);
  });

  it('attributes View Engine multi listeners to the services that retained their removers', () => {
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    let reads = 0;
    const create = () => [
      new Proxy(
        {
          remove: manager.addEventListener(
            node.nativeElement,
            'input',
            () => undefined,
          ),
          get value() {
            reads += 1;
            return 'initial';
          },
          hidden: true,
        },
        {
          getOwnPropertyDescriptor: (target, key) =>
            key === 'hidden'
              ? undefined
              : Object.getOwnPropertyDescriptor(target, key),
        },
      ),
      {
        remove: manager.addEventListener(
          node.nativeElement,
          'blur',
          () => undefined,
        ),
      },
    ];
    const provider = { token: NG_VALUE_ACCESSOR, value: create };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      accessors: { parent: elDef, flags: 1024, provider },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const [first, second] = provider.value();
    expect(reads).toBe(0);
    expect(hasFormListener(node, ['input'], first)).toBe(true);
    expect(hasFormListener(node, ['blur'], first)).toBe(false);
    expect(hasFormListener(node, ['input'], second)).toBe(false);
    expect(hasFormListener(node, ['blur'], second)).toBe(true);
    first.remove();
    expect(hasFormListener(node, ['input'], first)).toBe(false);
    expect(hasFormListener(node, ['blur'], second)).toBe(true);
    second.remove();
  });

  it('does not assign a multi provider listener to a sibling without a matching remover', () => {
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    const create = () => {
      const remove = manager.addEventListener(
        node.nativeElement,
        'blur',
        () => undefined,
      );
      remove();
      // A local multi provider can supply an accessor alongside a primitive value.
      return [
        {
          cleanup: [
            manager.addEventListener(
              node.nativeElement,
              'input',
              () => undefined,
            ),
          ],
        },
        { remove },
        false,
      ] as const;
    };
    const provider = { token: 'parts', value: create };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      parts: { parent: elDef, flags: 1024, provider },
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const [first, second, flag] = provider.value();
    expect(flag).toBe(false);
    expect(hasFormListener(node, ['input'], first)).toBe(true);
    expect(hasFormListener(node, ['input'], second)).toBe(false);
    expect(hasFormListener(node, ['blur'], second)).toBe(false);
    first.cleanup[0]();
    expect(hasFormListener(node, ['input'], first)).toBe(false);
  });

  it('keeps earlier View Engine registrations when a factory hides one of its cleanup callbacks', () => {
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    let removeBlur: RemoveListener = () => undefined;
    const existing = { cleanup: new Map<string, RemoveListener>() };
    const create = (accessor: typeof existing) => {
      accessor.cleanup.set(
        'input',
        manager.addEventListener(
          node.nativeElement,
          'input',
          () => undefined,
        ),
      );
      removeBlur = manager.addEventListener(
        node.nativeElement,
        'blur',
        () => undefined,
      );
      return [accessor];
    };
    const provider = { token: NG_VALUE_ACCESSOR, value: create };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      accessors: { parent: elDef, flags: 1024, provider },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const [accessor] = provider.value(existing);
    expect(accessor).toBe(existing);
    expect(hasFormListener(node, ['input'], existing)).toBe(true);
    expect(hasFormListener(node, ['blur'], existing)).toBe(true);
    removeBlur();
    expect(hasFormListener(node, ['blur'], existing)).toBe(false);
    expect(hasFormListener(node, ['input'], existing)).toBe(true);
    existing.cleanup.get('input')!();
    expect(hasFormListener(node, ['input'], existing)).toBe(false);
  });

  it('keeps earlier listeners on an accessor returned indirectly by a View Engine factory', () => {
    // The injector can return a service that is absent from the factory arguments.
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    class Accessor {
      public removeInput = manager.addEventListener(
        node.nativeElement,
        'input',
        () => undefined,
      );
    }
    const service = { token: Accessor, value: Accessor };
    let removeBlur: RemoveListener = () => undefined;
    const create = (injector: Injector) => {
      removeBlur = manager.addEventListener(
        node.nativeElement,
        'blur',
        () => undefined,
      );
      return [injector.get(Accessor)];
    };
    const provider = { token: NG_VALUE_ACCESSOR, value: create };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
      service: { parent: elDef, flags: 512, provider: service },
      accessors: { parent: elDef, flags: 1024, provider },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;
    const existing = new service.value();
    const injector = Injector.create({
      providers: [{ provide: Accessor, useValue: existing }],
    });
    const [accessor] = provider.value(injector);

    expect(accessor).toBe(existing);
    expect(hasFormListener(node, ['input'], accessor)).toBe(true);
    expect(hasFormListener(node, ['blur'], accessor)).toBe(true);
    removeBlur();
    expect(hasFormListener(node, ['input'], accessor)).toBe(true);
    existing.removeInput();
    expect(hasFormListener(node, ['input', 'blur'], accessor)).toBe(
      false,
    );
  });

  it('separates View Engine factory listeners by their cleanup collections', () => {
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    const cleanup: { change: RemoveListener } = Object.create(null);
    const create = () => {
      const input = manager.addEventListener(
        node.nativeElement,
        'input',
        () => undefined,
      );
      const blur = manager.addEventListener(
        node.nativeElement,
        'blur',
        () => undefined,
      );
      cleanup.change = manager.addEventListener(
        node.nativeElement,
        'change',
        () => undefined,
      );
      return [
        {
          manager,
          selected: new Proxy(new Set<string>(), {}),
          cleanup: new Map([['input', input]]),
        },
        { cleanup, removers: new Set([blur, () => undefined]) },
      ] as const;
    };
    const provider = { token: NG_VALUE_ACCESSOR, value: create };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      accessors: { parent: elDef, flags: 1024, provider },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const [first, second] = provider.value();
    expect(hasFormListener(node, ['input'], first)).toBe(true);
    expect(hasFormListener(node, ['change', 'blur'], first)).toBe(
      false,
    );
    expect(hasFormListener(node, ['input'], second)).toBe(false);
    expect(hasFormListener(node, ['change'], second)).toBe(true);
    expect(hasFormListener(node, ['blur'], second)).toBe(true);
    first.cleanup.get('input')!();
    cleanup.change();
    for (const remove of second.removers) {
      remove();
    }
    expect(hasFormListener(node, ['input'], first)).toBe(false);
    expect(hasFormListener(node, ['change', 'blur'], second)).toBe(
      false,
    );
  });

  it('dispatches opaque factory events for an existing accessor beside a new multi value', () => {
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    let removeInput: RemoveListener = () => undefined;
    const create = (accessor: object) => {
      removeInput = manager.addEventListener(
        node.nativeElement,
        'input',
        () => undefined,
      );
      return [{}, accessor];
    };
    const provider = { token: 'parts', value: create };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      parts: { parent: elDef, flags: 1024, provider },
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const [value, existing] = provider.value({});
    expect(hasFormListener(node, ['input'], existing)).toBe(true);
    removeInput();
    expect(hasFormListener(node, ['input'], existing)).toBe(false);
    expect(hasFormListener(node, ['input'], value)).toBe(false);
  });

  it('distinguishes a View Engine control factory from its accessor dependencies', () => {
    // View Engine passes the resolved list to the factory. The root runner uses Ivy.
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    class Accessor {
      public writeValue(): void {}
      public registerOnChange() {
        return manager.addEventListener(
          node.nativeElement,
          'input',
          () => undefined,
        );
      }
      public registerOnTouched() {
        return manager.addEventListener(
          node.nativeElement,
          'blur',
          () => undefined,
        );
      }
    }
    const directive = { token: Accessor, value: Accessor };
    const accessors = {
      token: NG_VALUE_ACCESSOR,
      value: (accessor: Accessor) => [accessor],
    };
    const control = {
      token: NgControl,
      value: (enabled: boolean, values: Accessor[]) => ({
        valueAccessor: values[0],
        remove: enabled && values[0].registerOnChange(),
      }),
    };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      directive: {
        parent: elDef,
        flags: 16_384,
        provider: directive,
      },
      accessors: { parent: elDef, flags: 1024, provider: accessors },
      control: { parent: elDef, flags: 1024, provider: control },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const accessor = new directive.value();
    const registered = control.value(true, accessors.value(accessor));
    expect(registered.valueAccessor).toBe(accessor);
    expect(accessor.registerOnChange).toBe(
      Accessor.prototype.registerOnChange,
    );
    expect(accessor.registerOnTouched).toBe(
      Accessor.prototype.registerOnTouched,
    );
    expect(hasFormListener(node, ['input'], accessor)).toBe(true);
    expect(hasFormListener(node, ['blur'], accessor)).toBe(false);
    if (registered.remove) {
      registered.remove();
    }
    expect(hasFormListener(node, ['input'], accessor)).toBe(false);
  });

  it('observes field accessors on a View Engine control host', () => {
    // The root runner has no View Engine provider table.
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    class Accessor {
      public remove = manager.addEventListener(
        node.nativeElement,
        'blur',
        () => undefined,
      );
    }
    const provider = { token: Accessor, value: Accessor };
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      accessor: { parent: elDef, flags: 16_384, provider },
      control: {
        parent: elDef,
        flags: 0,
        provider: { token: NgControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;

    const accessor = new provider.value();
    expect(provider.value).toBe(Accessor);
    expect(hasFormListener(node, ['blur'], accessor)).toBe(true);
    accessor.remove();
    expect(hasFormListener(node, ['blur'], accessor)).toBe(false);
  });

  it('distinguishes View Engine renderer listeners from compiled outputs', () => {
    // The root runner uses Ivy. View Engine installs local outputs before creating directives.
    const node = new DebugElement(document.createElement('input'));
    const manager = TestBed.inject(EventManager);
    class Accessor extends CustomControl {
      public registerOnChange(): void {}
      public writeValue(): void {}
      public ngOnInit() {
        return manager.addEventListener(
          node.nativeElement,
          'blur',
          () => undefined,
        );
      }
    }
    const provider = {
      token: Accessor,
      value: Accessor,
      deps: [{ token: Renderer2 }],
    };
    const elDef = {
      element: { publicProviders: {} },
      outputs: [
        { target: 'window', eventName: 'blur' },
        { target: null, eventName: 'input' },
        { target: 'component', eventName: 'blur' },
      ],
    };
    elDef.element.publicProviders = {
      control: { parent: elDef, flags: 16_384, provider },
      sibling: {
        parent: elDef,
        flags: 16_384,
        provider: { token: CustomControl, value: CustomControl },
      },
      service: { parent: elDef, flags: 0, provider },
      parent: { parent: {}, flags: 16_384, provider },
      replacement: {
        parent: elDef,
        flags: 16_384,
        provider: { token: Accessor, value: CustomControl },
      },
    };
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement._debugContext = { elDef };
    debugElement.nativeElement = node.nativeElement;
    expect(debugElement.nativeElement).toBe(node.nativeElement);
    const events = [{ name: 'input' }, { name: 'blur' }];
    coreDefineProperty(node, 'injector', { elDef });
    coreDefineProperty(node, 'providerTokens', [Accessor]);
    coreDefineProperty(node, 'listeners', events);
    const accessor = new provider.value();
    expect(provider.value).toBe(Accessor);
    expect(accessor instanceof Accessor).toBe(true);

    expect(hasFormListener(node, ['blur'], accessor)).toBe(false);
    events.push({ name: 'blur' });
    const remove = accessor.ngOnInit();
    expect(hasFormListener(node, ['blur'], accessor)).toBe(true);
    expect(hasFormListener(node, ['blur'], accessor, 'touch')).toBe(
      false,
    );
    // A listener from registration can remain in the debug list after removal.
    remove();
    rememberRendererEvent(node, 'blur');
    expect(hasFormListener(node, ['blur'], accessor)).toBe(false);
  });

  it('ignores a sibling renderer when the View Engine accessor has no renderer', () => {
    const node = new DebugElement(document.createElement('input'));
    const elDef = { element: { publicProviders: {} }, outputs: [] };
    elDef.element.publicProviders = {
      control: {
        parent: elDef,
        provider: { token: CustomControl, deps: [] },
      },
    };
    coreDefineProperty(node, 'injector', { elDef });
    coreDefineProperty(node, 'providerTokens', [CustomControl]);
    coreDefineProperty(node, 'listeners', [{ name: 'blur' }]);

    expect(hasFormListener(node, ['blur'], new CustomControl())).toBe(
      false,
    );
  });

  it('keeps a template listener separate without a local provider table', () => {
    const node = new DebugElement(document.createElement('input'));
    const prototype = { addChild: () => undefined };
    installViewEngineAccessors(prototype);
    installViewEngineAccessors(prototype);
    const debugElement = Object.create(prototype);
    debugElement.nativeElement = node.nativeElement;
    expect(debugElement.nativeElement).toBe(node.nativeElement);
    coreDefineProperty(
      node,
      'injector',
      Injector.create({ providers: [] }),
    );
    coreDefineProperty(node, 'providerTokens', [CustomControl]);
    coreDefineProperty(node, 'listeners', [{ name: 'blur' }]);

    expect(hasFormListener(node, ['blur'], new CustomControl())).toBe(
      false,
    );
    // A public token can also come from a parent injector.
    coreDefineProperty(node, 'injector', {
      elDef: { element: { publicProviders: {} }, outputs: [] },
    });
    expect(hasFormListener(node, ['blur'], new CustomControl())).toBe(
      false,
    );
  });

  it('distinguishes a stale View Engine listener from a separate template listener', () => {
    // Ivy has no stored debug list. Model the entries left by View Engine's DebugRenderer2.
    const node = new DebugElement(document.createElement('div'));
    const events = [{ name: 'blur' }];
    coreDefineProperty(node, 'listeners', events);
    // A listener registered outside the view must leave this node alone.
    rememberRendererEvent(null, 'blur');
    expect(hasFormListener(node, ['blur'])).toBe(true);

    rememberRendererEvent(node, 'blur');
    expect(hasFormListener(node, ['blur'])).toBe(false);
    events.push({ name: 'blur' });
    expect(hasFormListener(node, ['blur'])).toBe(true);
  });

  it('identifies the selected listener without Ivy directive slots', () => {
    // The root runner uses Ivy. View Engine exposes only the accessor and the listeners here.
    const node = new DebugElement(document.createElement('input'));
    coreDefineProperty(
      node,
      'injector',
      Injector.create({ providers: [] }),
    );
    coreDefineProperty(node, 'listeners', [
      { name: 'input' },
      { name: 'blur' },
    ]);
    const accessor = new CustomControl();
    let reads = 0;
    helperDefinePropertyDescriptor(accessor, 'constructor', {
      get: () => {
        reads += 1;
        return Object;
      },
    });

    expect(hasFormListener(node, ['input'], accessor, 'change')).toBe(
      true,
    );
    expect(hasFormListener(node, ['blur'], accessor, 'touch')).toBe(
      false,
    );
    expect(reads).toBe(0);
  });
});
