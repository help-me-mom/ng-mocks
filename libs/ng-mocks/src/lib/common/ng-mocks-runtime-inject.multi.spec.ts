import { EnvironmentInjector, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  installRuntimeInject,
  resetRuntimeInject,
} from './ng-mocks-runtime-inject';
import { createMultiFallback } from './ng-mocks-test-bed-providers';

/**
 * Angular normally converts optional requests to numeric flags before
 * the environment lookup. Exercise the original options and injectors
 * without Ivy records alongside tests/root-providers/kept-multi-token.
 */
describe('ng-mocks-runtime-inject:multi providers', () => {
  const plugins = new InjectionToken<string[]>('plugins');

  afterEach(() => resetRuntimeInject());

  it('uses the optional fallback only for the kept declaration', () => {
    TestBed.configureTestingModule({
      providers: [createMultiFallback(plugins)],
    });
    const injector = TestBed.inject(EnvironmentInjector);
    const fallback = ['local'];
    const directive = {
      ɵdir: {
        factory: () => ({
          optional: injector.get(plugins, undefined, {
            optional: true,
          }),
          local: injector.get(plugins, fallback, { optional: true }),
          required: injector.get(plugins),
        }),
      },
    };
    installRuntimeInject(injector, new Set(), new Set(), {
      candidates: [directive],
      keptDependencies: new Set([directive]),
      omittedMulti: new Set([plugins]),
    });

    const result = directive.ɵdir.factory();
    expect(result.optional).toBeNull();
    expect(result.local).toBe(fallback);
    expect(result.required).toEqual([]);
    expect(result.required).toBe(injector.get(plugins));
  });

  it('forwards a kept lookup to a custom injector', () => {
    const local = ['custom'];
    const callbacks: Array<() => void> = [];
    const injector = {
      get: (...args: unknown[]) => args[0] === plugins && local,
      onDestroy: (callback: () => void) => callbacks.push(callback),
    };
    const directive = {
      ɵdir: {
        factory: () =>
          injector.get(plugins, null, { optional: true }),
      },
    };
    const factory = directive.ɵdir.factory;
    installRuntimeInject(injector, new Set(), new Set(), {
      candidates: [directive],
      keptDependencies: new Set([directive]),
      omittedMulti: new Set([plugins]),
    });

    expect(directive.ɵdir.factory()).toBe(local);
    callbacks[0]();
    expect(directive.ɵdir.factory).toBe(factory);
  });

  it('shares a multi mock with a factory on a custom injector', () => {
    const settings = new InjectionToken<string[]>('settings');
    const callbacks: Array<() => void> = [];
    const injector = {
      get: (token: unknown): string[] => {
        if (token === settings) {
          return injector.get(plugins);
        }
        return ['original'];
      },
      onDestroy: (callback: () => void) => callbacks.push(callback),
    };
    const directive = {
      ɵdir: { factory: () => injector.get(plugins) },
    };
    installRuntimeInject(injector, new Set(), new Set(), {
      candidates: [directive],
      moduleServices: new Set([settings]),
      omittedMulti: new Set([plugins]),
    });

    const value = injector.get(settings);
    expect(value).toEqual([]);
    expect(directive.ɵdir.factory()).toBe(value);
    callbacks[0]();
    expect(injector.get(settings)).toEqual(['original']);
  });

  it('restores a cached view without multi providers', () => {
    const view = {};
    const component = { ɵcmp: { tView: view } };
    const callbacks: Array<() => void> = [];
    const injector = {
      get: () => undefined,
      onDestroy: (callback: () => void) => callbacks.push(callback),
    };
    installRuntimeInject(injector, new Set(), new Set(), {
      candidates: [component],
    });
    expect(component.ɵcmp.tView).toBeNull();
    callbacks[0]();
    expect(component.ɵcmp.tView).toBe(view);
  });
});
