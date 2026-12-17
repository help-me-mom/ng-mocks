import { NgModule } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import {
  getRetainedModule,
  installTemplateOverrides,
} from './ng-mocks-template-overrides';

describe('ng-mocks-template-overrides', () => {
  it('retains the queued removals before a module resolver is available', () => {
    // View Engine queues module overrides before creating the compiler.
    // Root TestBed creates its resolver immediately.
    const group = [{ provide: 'name', useValue: 'removed' }];
    const metadata = { providers: [group] };
    @NgModule(metadata)
    class QueuedModule {}
    TestBed.overrideModule(QueuedModule, { remove: metadata });
    const bed = getTestBed() as {
      _compiler?: { resolvers?: object };
    };
    const owner: typeof TestBed & {
      ngMocksOverrides?: Map<unknown, unknown>;
    } = TestBed;
    const compiler = bed._compiler;
    const overrides = owner.ngMocksOverrides;
    try {
      owner.ngMocksOverrides = undefined;
      bed._compiler = undefined;
      expect(
        getRetainedModule(QueuedModule, metadata)?.original.providers,
      ).toEqual([]);
      bed._compiler = {};
      expect(
        getRetainedModule(QueuedModule, metadata)?.original.providers,
      ).toEqual([]);
      bed._compiler.resolvers = {};
      expect(
        getRetainedModule(QueuedModule, metadata)?.original.providers,
      ).toEqual([]);
    } finally {
      bed._compiler = compiler;
      owner.ngMocksOverrides = overrides;
    }
  });

  it('restores a compiled accessor factory and its captured initialization hook', () => {
    // Early Ivy copies ngOnInit into the definition before TestBed creates the view.
    let calls = 0;
    class Accessor {
      public static ɵdir = {
        factory: () => new Accessor(),
        onInit: () => {
          calls += 1;
        },
      };
      public writeValue(): void {}
      public registerOnChange(): void {}
    }
    const original = { ...Accessor.ɵdir };
    const compiler = {
      applyProviderOverrides: () => undefined,
      compileTypesSync: () => false,
      seenDirectives: new Set([Accessor]),
    };
    installTemplateOverrides({
      _compiler: compiler,
      overrideComponent: TestBed.overrideComponent,
      overrideDirective: TestBed.overrideDirective,
      overridePipe: TestBed.overridePipe,
    });
    compiler.compileTypesSync();
    expect(Accessor.ɵdir.factory).toBe(original.factory);
    compiler.applyProviderOverrides();
    const instance = Accessor.ɵdir.factory();
    expect(Accessor.ɵdir.onInit).not.toBe(original.onInit);
    Accessor.ɵdir.onInit.call(instance);
    expect(calls).toBe(1);

    TestBed.resetTestingModule();
    expect(Accessor.ɵdir.factory).toBe(original.factory);
    expect(Accessor.ɵdir.onInit).toBe(original.onInit);
  });

  it('observes host directives appended by early Ivy and restores their definitions', () => {
    // The root compiler returns a new result instead of appending to the matches.
    class Accessor {
      public writeValue(): void {}
      public registerOnChange(): void {}
    }
    const host = { type: Accessor, factory: () => new Accessor() };
    class Owner {
      public static ɵcmp = {
        findHostDirectiveDefs: (
          current: object,
          matches: Array<typeof host>,
          configs: Map<object, object>,
        ) => {
          matches.push(host);
          configs.set(host, current);
        },
      };
    }
    const factory = host.factory;
    const append = Owner.ɵcmp.findHostDirectiveDefs;
    const compiler = {
      applyProviderOverrides: () => undefined,
      compileTypesSync: () => false,
      seenComponents: new Set([Owner]),
    };
    installTemplateOverrides({
      _compiler: compiler,
      overrideComponent: TestBed.overrideComponent,
      overrideDirective: TestBed.overrideDirective,
      overridePipe: TestBed.overridePipe,
    });
    compiler.applyProviderOverrides();
    const matches: Array<typeof host> = [];
    const configs = new Map<object, object>();
    Owner.ɵcmp.findHostDirectiveDefs(Owner.ɵcmp, matches, configs);
    expect(matches).toEqual([host]);
    expect(configs.get(host)).toBe(Owner.ɵcmp);
    expect(host.factory).not.toBe(factory);

    TestBed.resetTestingModule();
    expect(host.factory).toBe(factory);
    expect(Owner.ɵcmp.findHostDirectiveDefs).toBe(append);
  });

  it('keeps a pass-through field lazy and restores its inherited hook after reset', () => {
    // The root compiler does not generate a pass-through input for FormField.
    // Angular must be free to delegate without selecting the accessor.
    class BaseField {
      public get controlValueAccessor(): never {
        throw new Error('unexpected accessor read');
      }

      public ɵngControlCreate(host: { hasPassThrough: boolean }) {
        return host.hasPassThrough;
      }
    }
    class Field extends BaseField {}
    const compiler = {
      applyProviderOverrides: () => undefined,
      compileTypesSync: () => false,
      seenDirectives: new Set([Field]),
    };
    installTemplateOverrides({
      _compiler: compiler,
      overrideComponent: TestBed.overrideComponent,
      overrideDirective: TestBed.overrideDirective,
      overridePipe: TestBed.overridePipe,
    });
    compiler.compileTypesSync();
    compiler.applyProviderOverrides();
    const field = new Field();
    expect(field.ɵngControlCreate({ hasPassThrough: true })).toBe(
      true,
    );

    TestBed.resetTestingModule();
    expect(
      Object.getOwnPropertyDescriptor(
        Field.prototype,
        'ɵngControlCreate',
      ),
    ).toBeUndefined();
  });

  it('preserves the compiler result when the TestBed does not expose its queues', () => {
    // The installed TestBed always has both queues. Other implementations
    // can expose the compile hook without exposing pending declarations.
    const result = {};
    let calls = 0;
    const compiler = {
      compileTypesSync: () => {
        calls += 1;
        return result;
      },
    };
    installTemplateOverrides({
      _compiler: compiler,
      overrideComponent: TestBed.overrideComponent,
      overrideDirective: TestBed.overrideDirective,
      overridePipe: TestBed.overridePipe,
    });
    expect(compiler.compileTypesSync()).toBe(result);
    expect(calls).toBe(1);
  });
});
