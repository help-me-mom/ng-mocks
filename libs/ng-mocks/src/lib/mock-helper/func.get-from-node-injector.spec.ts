import {
  Directive,
  InjectionToken,
  Injector,
  Pipe,
  PipeTransform,
} from '@angular/core';

import coreDefineProperty from '../common/core.define-property';
import coreInjector from '../common/core.injector';

import funcGetFromNodeInjector from './func.get-from-node-injector';

@Pipe({ name: 'target14926' })
class TargetPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

describe('func.get-from-node-injector', () => {
  it('compares a View Engine alias with its parent when the dependency is inherited', () => {
    const token = new InjectionToken<object>('alias');
    const link = new InjectionToken<object>('link');
    const value = {};
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      alias: {
        parent: elDef,
        flags: 2048,
        provider: { token, deps: [{ token: link }] },
      },
    };
    const parent = Injector.create({
      providers: [{ provide: token, useValue: value }],
    });
    const injector = Injector.create({ providers: [], parent });
    coreDefineProperty(injector, 'elDef', elDef);
    const node = {
      injector,
      providerTokens: [token],
      parent: { injector: parent, parent: null },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);
    expect(result).toEqual([]);
  });

  it('keeps a private View Engine service out of a public alias chain', () => {
    const token = new InjectionToken<object>('alias');
    const link = new InjectionToken<object>('private');
    const value = {};
    const elDef = {
      element: { publicProviders: {}, allProviders: {} },
    };
    elDef.element.publicProviders = {
      alias: {
        parent: elDef,
        flags: 2048,
        provider: { token, deps: [{ token: link }] },
      },
    };
    elDef.element.allProviders = {
      service: {
        parent: elDef,
        flags: 8192 | 512,
        provider: { token: link },
      },
    };
    const parent = Injector.create({
      providers: [{ provide: token, useValue: value }],
    });
    const injector = Injector.create({ providers: [], parent });
    coreDefineProperty(injector, 'elDef', elDef);
    const node = {
      injector,
      providerTokens: [token, link],
      parent: { injector: parent, parent: null },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);
    expect(result).toEqual([]);
  });

  it('follows a View Engine alias to a local provider without probing the parent', () => {
    const token = new InjectionToken<object>('local');
    const link = new InjectionToken<object>('link');
    const value = {};
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      local: {
        parent: elDef,
        flags: 2048,
        provider: { token, deps: [{ token: link }] },
      },
      link: { parent: elDef, flags: 256, provider: { token: link } },
    };
    const injector = Injector.create({
      providers: [{ provide: token, useValue: value }],
    });
    coreDefineProperty(injector, 'elDef', elDef);
    let calls = 0;
    const node = {
      injector,
      providerTokens: [token, link],
      parent: {
        injector: {
          get: () => {
            calls += 1;
            return value;
          },
        },
      },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);
    expect(result).toEqual([value]);
    expect(calls).toBe(0);
  });

  it('uses the public View Engine provider map without changing the host injector', () => {
    // The root runtime uses Ivy. View Engine selects a map on the element definition.
    const token = new InjectionToken<object>('projected');
    const inherited = {};
    const privateValue = {};
    const host = {
      element: {
        publicProviders: { value: inherited },
        allProviders: { value: privateValue },
      },
    };
    const injector = {
      elDef: host,
      get() {
        return this.elDef.element.allProviders.value;
      },
    };
    const node = {
      injector: { elDef: { parent: host }, get: () => inherited },
      providerTokens: [],
      parent: { injector },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);
    expect(result).toEqual([]);
    expect(injector.get()).toBe(privateValue);
    expect(injector.elDef).toBe(host);
  });

  it('uses the View Engine declaration view without changing the embedded root injector', () => {
    // The root runtime uses Ivy. View Engine checks the element before the declaration view.
    const token = new InjectionToken<object>('embedded');
    const value = {};
    const elDef = {};
    const probes: Array<object | undefined> = [];
    const injector = {
      elDef,
      view: { parentNodeDef: { element: {} } },
      get() {
        probes.push(this.elDef);
        return value;
      },
    };
    const node = {
      injector,
      providerTokens: [],
      parent: {
        nativeNode: { nodeName: '#comment' },
        injector: Injector.create({ providers: [] }),
      },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);
    expect(result).toEqual([]);
    expect(probes).toEqual([elDef, undefined]);
    expect(injector.elDef).toBe(elDef);
  });

  it('matches a View Engine alias target to its own declaration anchor', () => {
    // The root runtime uses Ivy. View Engine shares anchor definitions across repeated views.
    const token = new InjectionToken<object>('alias');
    const link = new InjectionToken<object>('link');
    const value = {};
    const elDef = { element: { publicProviders: {} } };
    elDef.element.publicProviders = {
      alias: {
        parent: elDef,
        flags: 2048,
        provider: { token, deps: [{ token: link }] },
      },
    };
    const anchor = { nodeIndex: 0, element: { publicProviders: {} } };
    anchor.element.publicProviders = {
      link: { parent: anchor, flags: 256, provider: { token: link } },
    };
    const declaration = { nodes: [{}] };
    const probes: Array<object | undefined> = [];
    const node = {
      nativeNode: document.createElement('span'),
      providerTokens: [token],
      injector: {
        elDef,
        view: { parentNodeDef: anchor, parent: declaration },
        get() {
          probes.push(this.elDef);
          return value;
        },
      },
      parent: {
        nativeNode: document.createComment('anchor'),
        providerTokens: [link],
        injector: { elDef: anchor, view: declaration },
      },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);
    expect(result).toEqual([value]);
    expect(probes).toEqual([elDef]);

    // Moving the view to another copy of the anchor requires the inherited value comparison.
    node.parent.injector.view = { nodes: [{}] };
    const moved: object[] = [];
    funcGetFromNodeInjector(moved, node as never, token);
    expect(moved).toEqual([]);
    expect(probes).toEqual([elDef, elDef, undefined]);
  });

  it('compares the parent value when a custom injector has no view metadata', () => {
    const token = new InjectionToken<object>('custom');
    const value = {};
    const anchor = { element: { publicProviders: {} } };
    anchor.element.publicProviders = {
      custom: { parent: anchor, flags: 256, provider: { token } },
    };
    const parent = Injector.create({
      providers: [{ provide: token, useValue: value }],
    });
    coreDefineProperty(parent, 'elDef', anchor);
    const node = {
      nativeNode: document.createElement('span'),
      providerTokens: [token],
      injector: Injector.create({ providers: [], parent }),
      parent: {
        nativeNode: document.createComment('anchor'),
        providerTokens: [token],
        injector: parent,
      },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token, 'first');
    expect(result).toEqual([]);
  });

  it('skips the projected node without mutating a two-argument Ivy injector', () => {
    const token = new InjectionToken<object>('projected');
    const value = {};
    const parent = {};
    const original = {
      parent,
      injectorIndex: 2,
      directiveStart: 2,
      directiveEnd: 2,
    };
    const probes: number[] = [];
    // The root Angular runtime only provides the newer three-argument get.
    const injector = {
      _tNode: original,
      _lView: [],
      get(key: unknown, fallback: unknown) {
        probes.push(this._tNode.injectorIndex);
        return key === token && this._tNode.parent === parent
          ? value
          : fallback;
      },
    };
    const node = {
      injector,
      providerTokens: [token],
      parent: {
        providerTokens: [token],
        injector: {
          _tNode: { directiveStart: 1, directiveEnd: 1 },
          _lView: [
            undefined,
            { blueprint: [{ canSeeViewProviders: true }] },
          ],
        },
      },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);
    expect(result).toEqual([]);
    expect(probes).toEqual([2, -1]);
    expect(injector._tNode).toBe(original);
  });

  it('uses the parent comparison for opaque Ivy metadata without evaluating getters', () => {
    const token = new InjectionToken<object>('local');
    const instance = {};
    let reads = 0;
    const recipe = {
      get provide() {
        reads += 1;
        return token;
      },
      useExisting: token,
    };
    const hidden = new Proxy(
      { provide: token, useValue: instance },
      {
        getOwnPropertyDescriptor: () => undefined,
      },
    );
    @Directive({ selector: '[opaque]', providers: [recipe, hidden] })
    class OpaqueDirective {}

    // The injector is already compiled. The remaining metadata is incomplete.
    const parent = Injector.create({
      providers: [{ provide: token, useValue: instance }],
    });
    const injector = Injector.create({ providers: [], parent });
    coreDefineProperty(injector, '_tNode', {
      directiveStart: 1,
      directiveEnd: 3,
    });
    const node = {
      injector,
      parent: { injector: parent, parent: null },
      providerTokens: [token, OpaqueDirective, class Unknown {}],
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);
    expect(result).toEqual([]);
    expect(reads).toBe(0);
  });

  it('counts an equal View Engine provider once for the element and its text', () => {
    const token = new InjectionToken<string>('local');
    const providers = [{ provide: token, useValue: 'same' }];
    const parent = Injector.create({ providers });
    const elDef = { nodeIndex: 1 };
    const element = {
      _debugContext: { nodeDef: elDef, elDef },
      injector: Injector.create({ providers, parent }),
      parent: { injector: parent, parent: null },
      providerTokens: [token],
    };
    // View Engine reports the element's injector on the text node too.
    const text = {
      ...element,
      _debugContext: { nodeDef: { nodeIndex: 2 }, elDef },
      parent: element,
    };
    const result: string[] = [];

    funcGetFromNodeInjector(result, element as never, token);
    expect(result).toEqual(['same']);
    funcGetFromNodeInjector(result, text as never, token);
    expect(result).toEqual(['same']);
  });

  it('forwards a local lazy provider failure without changing the results', () => {
    const token = new InjectionToken<string>('local');
    const originalError = new Error('local provider failure');
    const factory = jasmine.createSpy('factory').and.callFake(() => {
      throw originalError;
    });
    const node = {
      injector: Injector.create({
        providers: [{ provide: token, useFactory: factory }],
      }),
      parent: null,
    };
    const result: string[] = ['existing'];
    let caught = false;

    try {
      funcGetFromNodeInjector(result, node as never, token);
    } catch (error) {
      caught = true;
      expect(error).toBe(originalError);
    }

    expect(caught).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(result).toEqual(['existing']);
  });

  it('forwards an inherited factory failure before a parent probe can retry it', () => {
    const token = new InjectionToken<string>('inherited');
    const originalError = new Error('inherited provider failure');
    const factory = jasmine.createSpy('factory').and.callFake(() => {
      throw originalError;
    });
    const parent = Injector.create({
      providers: [{ provide: token, useFactory: factory }],
    });
    const node = {
      injector: Injector.create({ parent, providers: [] }),
      parent: { injector: parent, parent: null },
    };
    const result: string[] = [];
    let caught = false;

    try {
      funcGetFromNodeInjector(result, node as never, token);
    } catch (error) {
      caught = true;
      expect(error).toBe(originalError);
    }

    expect(caught).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(result).toEqual([]);
  });

  it('keeps a successful local override when the optional parent provider fails', () => {
    const token = new InjectionToken<object>('override');
    const instance = {};
    const factory = jasmine
      .createSpy('parent factory')
      .and.callFake(() => {
        throw new Error('unused parent provider');
      });
    const parent = Injector.create({
      providers: [{ provide: token, useFactory: factory }],
    });
    const node = {
      injector: Injector.create({
        parent,
        providers: [{ provide: token, useValue: instance }],
      }),
      parent: { injector: parent, parent: null },
    };
    const result: object[] = [];

    funcGetFromNodeInjector(result, node as never, token);

    expect(result.length).toBe(1);
    expect(result[0]).toBe(instance);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('preserves missing and undefined node results while retaining null and false', () => {
    const missing = new InjectionToken<string>('missing');
    const provided = new InjectionToken<undefined | null | boolean>(
      'provided',
    );
    const missingResult: string[] = [];
    const result: Array<undefined | null | boolean> = [];
    const missingNode = {
      injector: Injector.create({ providers: [] }),
      parent: null,
    };

    funcGetFromNodeInjector(
      missingResult,
      missingNode as never,
      missing,
    );
    expect(missingResult).toEqual([]);
    for (const value of [undefined, null, false]) {
      const node = {
        injector: Injector.create({
          providers: [{ provide: provided, useValue: value }],
        }),
        parent: null,
      };
      funcGetFromNodeInjector(result, node as never, provided);
    }

    expect(result).toEqual([null, false]);
  });

  it('keeps inherited instances at the parent and deduplicates shared class instances', () => {
    class Service {}

    const instance = new Service();
    const parentInjector = Injector.create({
      providers: [{ provide: Service, useValue: instance }],
    });
    const parent = { injector: parentInjector, parent: null };
    const child = {
      injector: Injector.create({
        parent: parentInjector,
        providers: [],
      }),
      parent,
    };
    const sibling = {
      injector: Injector.create({
        providers: [{ provide: Service, useValue: instance }],
      }),
      parent: null,
    };
    const result: Service[] = [];

    funcGetFromNodeInjector(result, child as never, Service);
    expect(result).toEqual([]);
    funcGetFromNodeInjector(result, parent as never, Service);
    funcGetFromNodeInjector(result, sibling as never, Service);
    expect(result.length).toBe(1);
    expect(result[0]).toBe(instance);
  });

  it('keeps the shared optional injector probe tolerant of failures', () => {
    const token = new InjectionToken<string>('optional');
    const factory = jasmine.createSpy('factory').and.callFake(() => {
      throw new Error('optional probe failure');
    });
    const injector = Injector.create({
      providers: [{ provide: token, useFactory: factory }],
    });

    expect(coreInjector(token, injector)).toBeUndefined();
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('keeps a failing nonlocal pipe provider optional during declaration discovery', () => {
    const factory = jasmine
      .createSpy('pipe factory')
      .and.callFake(() => {
        throw new Error(
          'nonlocal pipe cannot resolve its dependency',
        );
      });
    const node = {
      injector: Injector.create({
        providers: [{ provide: TargetPipe, useFactory: factory }],
      }),
      parent: null,
      providerTokens: [],
    };
    const result: TargetPipe[] = [];

    funcGetFromNodeInjector(result, node as never, TargetPipe);

    expect(result).toEqual([]);
    expect(factory).toHaveBeenCalledTimes(1);
  });

  it('forwards the original error from a local pipe provider', () => {
    const originalError = new Error('local pipe provider failure');
    const factory = jasmine
      .createSpy('pipe factory')
      .and.callFake(() => {
        throw originalError;
      });
    const node = {
      injector: Injector.create({
        providers: [{ provide: TargetPipe, useFactory: factory }],
      }),
      parent: null,
      providerTokens: [TargetPipe],
    };
    const result: TargetPipe[] = [];
    let caught = false;

    try {
      funcGetFromNodeInjector(result, node as never, TargetPipe);
    } catch (error) {
      caught = true;
      expect(error).toBe(originalError);
    }

    expect(caught).toBe(true);
    expect(factory).toHaveBeenCalledTimes(1);
    expect(result).toEqual([]);
  });

  it('preserves a successful nonlocal pipe provider identity', () => {
    const instance = new TargetPipe();
    const node = {
      injector: Injector.create({
        providers: [{ provide: TargetPipe, useValue: instance }],
      }),
      parent: null,
      providerTokens: [],
    };
    const result: TargetPipe[] = [];

    funcGetFromNodeInjector(result, node as never, TargetPipe);

    expect(result.length).toBe(1);
    expect(result[0]).toBe(instance);
    expect(result[0].transform('value')).toBe('value');
  });
});
