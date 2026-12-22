import { InjectionToken, Injector } from '@angular/core';
import { getTestBed } from '@angular/core/testing';

import {
  applyProviderDefaults,
  createMultiFallback,
  resetProviderDefaults,
} from './ng-mocks-test-bed-providers';
import applyViewEngineAliases from './ng-mocks-view-engine-aliases';

/**
 * View Engine resolves alias targets during compilation. The root
 * suite uses Ivy, so supply the compiler metadata for the late alias
 * in tests/root-providers/omitted-multi-alias.spec.ts.
 */
describe('ng-mocks-test-bed-providers:compiled aliases', () => {
  it('adds the missing multi target to the compiled module once', () => {
    class TestModule {}
    const plugins = new InjectionToken<string[]>('plugins');
    const owner = { reference: TestModule };
    const target = { identifier: { reference: plugins } };
    const added: Array<{
      token: unknown;
      useFactory: (injector: Injector) => unknown;
    }> = [];
    const metadata = {
      type: owner,
      transitiveModule: {
        providers: [
          {
            provider: {
              token: { value: 'list' },
              useExisting: target,
            },
          },
          {
            provider: {
              token: { value: 'copy' },
              useExisting: target,
            },
          },
        ],
        addProvider: (
          provider: (typeof added)[number],
          type: object,
        ) => {
          expect(type).toBe(owner);
          added.push(provider);
        },
      },
    };
    const resolver = {
      getNgModuleMetadata: (type: unknown) => {
        expect(type).toBe(TestModule);
        return metadata;
      },
      getProviderMetadata: (provider: (typeof added)[number]) =>
        provider,
    };
    const bed = getTestBed() as {
      _compiler?: object;
      _createCompilerAndModule?: () => unknown;
    };
    const compiler = bed._compiler;
    try {
      bed._compiler = undefined;
      bed._createCompilerAndModule = () => {
        bed._compiler = {
          _compiler: { _metadataResolver: resolver },
        };
        return TestModule;
      };
      applyProviderDefaults({}, [], {
        explicit: new Map(),
        omittedMulti: new Set([plugins]),
      });

      expect(added.length).toBe(0);
      expect(bed._createCompilerAndModule()).toBe(TestModule);
      expect(added.length).toBe(1);
      expect(added[0].token).toBe(plugins);
      expect(added[0].useFactory(Injector.NULL)).toEqual([]);
    } finally {
      resetProviderDefaults();
      bed._compiler = compiler;
      delete bed._createCompilerAndModule;
    }
  });

  it('skips replaced aliases and targets with a registration', () => {
    class TestModule {}
    const removed = { value: 'removed' };
    const alias = { value: 'alias' };
    const supplied = new InjectionToken<string[]>('active');
    const active = { identifier: { reference: supplied } };
    const plugins = { value: 'plugins' };
    const added: Array<{ token: unknown }> = [];
    const resolver = {
      getNgModuleMetadata: () => ({
        type: { reference: TestModule },
        transitiveModule: {
          providers: [
            { provider: { token: alias, useExisting: removed } },
            { provider: { token: alias, useExisting: active } },
            { provider: { token: active, multi: true } },
            {
              provider: {
                token: { value: 'multiple' },
                useExisting: plugins,
                multi: true,
              },
            },
          ],
          addProvider: (provider: { token: unknown }) =>
            added.push(provider),
        },
      }),
      getProviderMetadata: (recipe: { token: unknown }) => recipe,
    };
    const bed = getTestBed() as { _compiler?: object };
    const compiler = bed._compiler;
    try {
      bed._compiler = { _compiler: { _metadataResolver: resolver } };
      applyViewEngineAliases(
        TestModule,
        new Set<unknown>(['removed', supplied, 'plugins']),
        createMultiFallback,
      );
      expect(added.length).toBe(1);
      expect(added[0].token).toBe('plugins');
    } finally {
      bed._compiler = compiler;
    }
  });

  it('defers fallback creation until the resolver is ready', () => {
    class TestModule {}
    const bed = getTestBed() as { _compiler?: object };
    const compiler = bed._compiler;
    const plugins = new Set(['plugins']);
    let calls = 0;
    const fallback = () => {
      calls += 1;
      return createMultiFallback('plugins');
    };
    try {
      bed._compiler = undefined;
      applyViewEngineAliases(TestModule, plugins, fallback);
      bed._compiler = {};
      applyViewEngineAliases(TestModule, plugins, fallback);
      expect(calls).toBe(0);
    } finally {
      bed._compiler = compiler;
    }
  });
});
