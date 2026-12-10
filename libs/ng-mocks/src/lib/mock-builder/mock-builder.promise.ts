import { NgModule } from '@angular/core';
import { TestBed, TestBedStatic, TestModuleMetadata } from '@angular/core/testing';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import { NG_MOCKS_ROOT_PROVIDERS } from '../common/core.tokens';
import { Type } from '../common/core.types';
import funcGetName from '../common/func.get-name';
import { isNgDef } from '../common/func.is-ng-def';
import { isNgModuleDefWithProviders } from '../common/func.is-ng-module-def-with-providers';
import ngMocksUniverse from '../common/ng-mocks-universe';

import { MockBuilder } from './mock-builder';
import { MockBuilderStash } from './mock-builder-stash';
import addRequestedProviders from './promise/add-requested-providers';
import applyPlatformModules from './promise/apply-platform-modules';
import createNgMocksOverridesToken from './promise/create-ng-mocks-overrides-token';
import createNgMocksToken from './promise/create-ng-mocks-token';
import createNgMocksTouchesToken from './promise/create-ng-mocks-touches-token';
import createRuntimeInjectProvider from './promise/create-runtime-inject-provider';
import handleEntryComponents from './promise/handle-entry-components';
import handleRootProviders from './promise/handle-root-providers';
import initNgModules from './promise/init-ng-modules';
import initUniverse from './promise/init-universe';
import parseMockArguments from './promise/parse-mock-arguments';
import parseProvider from './promise/parse-provider';
import { BuilderData } from './promise/types';
import {
  IMockBuilder,
  IMockBuilderConfig,
  IMockBuilderConfigAll,
  IMockBuilderProvider,
  IMockBuilderResult,
} from './types';

const normaliseModule = (
  module: any,
): {
  def: Type<any>;
  providers?: NgModule['providers'];
} =>
  isNgModuleDefWithProviders(module)
    ? { def: module.ngModule, providers: module.providers }
    : { def: module, providers: undefined };

const generateProviderValue = (provider: any, existing: any, multi: boolean): any =>
  multi ? [...(Array.isArray(existing) ? existing : /* istanbul ignore next */ []), provider] : provider;

const defaultMock = {}; // simulating Symbol

export interface MockBuilderPromise {
  [Symbol.toStringTag]: 'Promise';
}

export class MockBuilderPromise implements IMockBuilder {
  protected buildConfig: BuilderData['configDef'] = new Map();
  protected beforeCC: Set<(testBed: TestBedStatic) => void> = new Set();
  protected configDef: BuilderData['configDef'] = new Map();
  protected defProviders: BuilderData['defProviders'] = new Map();
  protected defValue: BuilderData['defValue'] = new Map();
  protected excludeDef: BuilderData['excludeDef'] = new Set();
  protected keepDef: BuilderData['keepDef'] = new Set();
  protected mockDef: BuilderData['mockDef'] = new Set();
  protected providerDef: BuilderData['providerDef'] = new Map();
  protected replaceDef: BuilderData['replaceDef'] = new Set();
  protected stash: MockBuilderStash = new MockBuilderStash();

  private get rootProviderDefault() {
    return this.configDef.has(NG_MOCKS_ROOT_PROVIDERS)
      ? undefined
      : ngMocksUniverse.getDefaults().get(NG_MOCKS_ROOT_PROVIDERS)?.[0];
  }

  public constructor(protected configDefault: IMockBuilderConfigAll) {
    // istanbul ignore else
    if (typeof Symbol !== 'undefined') {
      (this as any)[Symbol.toStringTag] = 'Promise';
    }
  }

  public beforeCompileComponents(callback: (testBed: TestBedStatic) => void): this {
    this.beforeCC.add(callback);

    return this;
  }

  public build(): TestModuleMetadata {
    this.stash.backup();
    const defStack = new CoreDefStack();
    ngMocksUniverse.config.set('mockNgDefResolver', defStack);
    ngMocksUniverse.flags.add('hasRootModule');

    try {
      const params = this.combineParams();

      const ngModule = initNgModules(params, initUniverse(params));
      addRequestedProviders(ngModule, params, defStack);
      handleRootProviders(ngModule, params, defStack);
      handleEntryComponents(ngModule);
      applyPlatformModules();

      const runtimeInjectProvider = createRuntimeInjectProvider(
        params.keepDef,
        params.configDef,
        ngModule.providers,
        this.configDefault.dependency !== true,
        params.excludeDef,
      );
      if (runtimeInjectProvider) {
        ngModule.providers.push(runtimeInjectProvider);
      }

      ngModule.providers.push(
        createNgMocksToken(),
        createNgMocksTouchesToken(),
        createNgMocksOverridesToken(params.replaceDef, params.defValue),
        MockBuilder as never,
      );

      this.buildConfig = params.configDef;
      return ngModule;
    } finally {
      ngMocksUniverse.flags.delete('hasRootModule');
      ngMocksUniverse.config.delete('mockNgDefResolver');
      this.stash.restore();
    }
  }

  // istanbul ignore next
  public async catch(reject?: ((reason: any) => PromiseLike<never>) | undefined | null): Promise<IMockBuilderResult> {
    return this.then().catch(reject);
  }

  public exclude(def: any): this {
    this.wipe(def);
    this.excludeDef.add(def);
    this.setConfigDef(def);

    return this;
  }

  // istanbul ignore next
  public async finally(callback?: (() => void) | null | undefined): Promise<IMockBuilderResult> {
    return this.then().finally(callback);
  }

  public keep(input: any, config?: IMockBuilderConfig): this {
    const { def, providers } = normaliseModule(input);

    const existing = this.keepDef.has(def) ? this.defProviders.get(def) : undefined;
    this.wipe(def);
    this.keepDef.add(def);

    // a magic to support modules with providers.
    if (providers || existing) {
      this.defProviders.set(def, [...(existing ?? []), ...(providers ?? [])]);
    }

    this.setConfigDef(def, config);

    return this;
  }

  public mock(input: any, a1: any = defaultMock, a2?: any): this {
    const { def, providers } = normaliseModule(input);

    const { config, mock } = parseMockArguments(def, a1, a2, defaultMock);
    if (isNgDef(mock) && isNgDef(input) && !isNgDef(input, 't')) {
      throw new Error(
        [
          `MockBuilder.mock(${funcGetName(input)}) received a class when its shape is expected.`,
          'Please try ngMocks.defaultMock instead.',
        ].join(' '),
      );
    }

    const existing = this.mockDef.has(def) ? this.defProviders.get(def) : undefined;
    this.wipe(def);
    this.mockDef.add(def);

    // a magic to support modules with providers.
    if (providers || existing) {
      this.defProviders.set(def, [...(existing ?? []), ...(providers ?? [])]);
    }

    this.setDefValue(def, mock);
    this.setConfigDef(def, config);

    return this;
  }

  public provide(def: IMockBuilderProvider): this {
    for (const provider of flatten(def)) {
      const { provide, multi } = parseProvider(provider);
      const existing = this.providerDef.has(provide) ? this.providerDef.get(provide) : [];
      this.providerDef.set(provide, generateProviderValue(provider, existing, multi));
    }

    return this;
  }

  public replace(source: Type<any>, destination: Type<any>, config?: IMockBuilderConfig): this {
    let fail = true;
    if (isNgDef(source, 'm') && isNgDef(destination, 'm')) {
      fail = false;
    } else if (isNgDef(source, 'c') && isNgDef(destination, 'c')) {
      fail = false;
    } else if (isNgDef(source, 'd') && isNgDef(destination, 'd')) {
      fail = false;
    } else if (isNgDef(source, 'p') && isNgDef(destination, 'p')) {
      fail = false;
    }

    if (fail) {
      throw new Error(
        'Cannot replace the declaration, both have to be a Module, a Component, a Directive or a Pipe, for Providers use `.mock` or `.provide`',
      );
    }

    this.wipe(source);
    this.replaceDef.add(source);
    this.defValue.set(source, destination);
    this.setConfigDef(source, config);

    return this;
  }

  // eslint-disable-next-line unicorn/no-thenable
  public async then<TResult1 = IMockBuilderResult>(
    fulfill?: ((value: IMockBuilderResult) => PromiseLike<TResult1>) | undefined | null,
    reject?: ((reason: any) => PromiseLike<any>) | undefined | null,
  ): Promise<TResult1> {
    const promise = new Promise<IMockBuilderResult>((resolve, rejectCompilation): void => {
      const testBed: TestBedStatic = TestBed.configureTestingModule(this.build()) as never;
      // eslint-disable-next-line unicorn/no-useless-spread -- Callbacks added during compilation belong to the next run.
      for (const callback of [...this.beforeCC]) {
        callback(testBed);
      }
      const testBedPromise = testBed.compileComponents();
      testBedPromise.then(() => {
        resolve({ testBed });
      }, rejectCompilation);
    });

    return promise.then(fulfill, reject);
  }

  private combineParams(): BuilderData {
    // Dependency discovery adds implicit decisions. Each build starts with the caller's explicit decisions.
    const params = {
      configDef: new Map(this.configDef),
      configDefault: this.configDefault,
      defProviders: this.defProviders,
      defValue: new Map(this.defValue),
      excludeDef: new Set(this.excludeDef),
      keepDef: new Set(this.keepDef),
      mockDef: new Set(this.mockDef),
      providerDef: this.providerDef,
      replaceDef: new Set(this.replaceDef),
    };
    const rootProviderDefault = this.rootProviderDefault;
    if (rootProviderDefault === 'keep' || rootProviderDefault === 'mock') {
      params.configDef.set(NG_MOCKS_ROOT_PROVIDERS, this.configDefault);
      if (rootProviderDefault === 'keep') {
        params.keepDef.add(NG_MOCKS_ROOT_PROVIDERS);
      } else {
        params.mockDef.add(NG_MOCKS_ROOT_PROVIDERS);
      }
    }

    return params;
  }

  private setConfigDef(def: any, config?: any): void {
    if (config || !this.configDef.has(def)) {
      this.configDef.set(def, config ?? this.configDefault);
    }
  }

  private setDefValue(def: any, mock: any): void {
    if (mock === defaultMock) {
      this.defValue.delete(def);
    } else {
      this.defValue.set(def, mock);
    }
  }

  private wipe(def: Type<any>): void {
    this.defProviders.delete(def);
    this.defValue.delete(def);
    this.excludeDef.delete(def);
    this.keepDef.delete(def);
    this.mockDef.delete(def);
    this.providerDef.delete(def);
    this.replaceDef.delete(def);
  }
}
