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
