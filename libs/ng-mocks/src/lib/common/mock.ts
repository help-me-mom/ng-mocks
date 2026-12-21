import { EventEmitter, Injector, Optional, PipeTransform, Self } from '@angular/core';
import * as angularCore from '@angular/core';

import { IMockBuilderConfig } from '../mock-builder/types';
import { applyPartialMock, applyStubOverrides } from '../mock-helper/mock-helper.stub';
import mockInstanceApply from '../mock-instance/mock-instance-apply';
import helperMockService from '../mock-service/helper.mock-service';
import { rememberBinding, rememberConstructed, snapshotMembers } from '../mock-service/helper.replay-instance';
import { getSpyCache } from '../mock-service/spy-cache';

import coreDefineProperty from './core.define-property';
import coreForm from './core.form';
import { AnyType, DirectiveIo } from './core.types';
import applyFormProxies from './func.apply-form-proxies';
import funcDirectiveIoParse from './func.directive-io-parse';
import funcIsMock from './func.is-mock';
import { isComponentPending } from './func.reflect-component-type';
import { applyInjectedPartial, getInjectedPartial, resolveMockDeclaration } from './ng-mocks-injected-declarations';
import { getDefaultMocks } from './ng-mocks-universe';

const applyOutputs = (instance: MockConfig & Record<keyof any, any>) => {
  for (const output of instance.__ngMocksConfig.outputs || []) {
    const { name } = funcDirectiveIoParse(output);
    if (Object.getOwnPropertyDescriptor(instance, name)) {
      continue;
    }
    const emitter = new EventEmitter();
    coreDefineProperty(instance, name, emitter, true);
    rememberBinding(instance, name, emitter);
  }
};

const applyInputs = (instance: MockConfig & Record<keyof any, any>) => {
  const inputFactory = (angularCore as any).input;
  // Older Angular versions do not expose the signal input factory.
  /* istanbul ignore if */
  if (typeof inputFactory !== 'function') {
    return;
  }

  for (const input of instance.__ngMocksConfig.inputs || []) {
    const { name, required, isSignal, transform } = funcDirectiveIoParse(input);
    if (!isSignal || Object.getOwnPropertyDescriptor(instance, name)) {
      continue;
    }

    const options = transform === undefined ? undefined : { transform };
    instance[name] =
      required && typeof inputFactory.required === 'function'
        ? inputFactory.required(options)
        : inputFactory(undefined, options);
    rememberBinding(instance, name, instance[name]);
  }
};

const applyPrototype = (instance: Mock, prototype: AnyType<any>) => {
  const properties: Array<string | symbol> = [];
  const methods = helperMockService.extractMethodsFromPrototype(prototype, properties);
  for (const prop of [...methods, ...properties]) {
    // Angular invokes the fallback view hook on the generated prototype.
    // Keep the declaration's own lifecycle spy local to the instance.
    if (prop === '__ngMocksConfig' || prop === 'ngAfterViewChecked') {
      continue;
    }
    const descriptor = helperMockService.extractPropertyDescriptor(prototype, prop);
    helperMockService.definePropertyDescriptor(instance, prop, descriptor);
  }
};

const applyMethods = (instance: Mock & Record<keyof any, any>, methods: Array<string | symbol>) => {
  for (const method of methods) {
    if (Object.getOwnPropertyDescriptor(instance, method)) {
      continue;
    }
    helperMockService.mock(instance, method);
  }
};

const applyProps = (instance: Mock & Record<keyof any, any>, properties: Array<string | symbol>) => {
  for (const prop of properties) {
    if (Object.getOwnPropertyDescriptor(instance, prop)) {
      continue;
    }
    helperMockService.mock(instance, prop, 'get');
    helperMockService.mock(instance, prop, 'set');
  }
};

export type ngMocksMockConfig = {
  config?: IMockBuilderConfig;
  hostBindings?: string[];
  hostListeners?: string[];
  init?: (instance: any) => void;
  isControlValueAccessor?: boolean;
  isValidator?: boolean;
  inputs?: Array<DirectiveIo>;
  outputs?: Array<DirectiveIo>;
  queryScanKeys?: string[];
  setControlValueAccessor?: boolean;
  transform?: PipeTransform['transform'];
};

const applyOverrides = (instance: any, mockOf: any, injector?: Injector): void => {
  const callbacks = getDefaultMocks(mockOf);
  const customizations = mockInstanceApply(mockOf);
  const partial = getInjectedPartial(mockOf);
  if (partial || callbacks.length > 0 || customizations.length > 0) {
    snapshotMembers(instance, mockOf);
  }
  const { stub, transform } = instance.__ngMocksConfig;
  if (stub || transform) {
    callbacks.push(() => {
      if (stub && !partial?.record) {
        // Apply declaration fields after defaults and before MockInstance. An injected partial
        // has its own replay step. The build already read a pipe's transform getter.
        applyStubOverrides(instance, stub, transform ? ['transform'] : []);
      }
      if (transform) {
        instance.transform = transform;
      }
    });
  }
  const provider = partial && applyInjectedPartial(instance, partial, customizations.length > 0);
  if (partial && provider) {
    callbacks.push(provider.setup);
    // Existing initializers can still assign a field before a later edit replaces it with a getter.
    if (partial.retained < customizations.length) {
      callbacks.push(...customizations.splice(0, partial.retained), provider.replay);
    }
  }
  callbacks.push(...customizations);

  for (const callback of callbacks) {
    const overrides = callback(instance, injector);
    if (!overrides) {
      continue;
    }
    applyPartialMock(instance, overrides);
  }
  provider?.restore();
};

export interface MockConfig {
  __ngMocksConfig: ngMocksMockConfig;
  __ngMocksCtor: { mockOf: AnyType<unknown> };
}

/**
 * Mock class is the base class for each mock.
 * Usually, it should not be used directly.
 */
export class Mock {
  protected __ngMocksConfig!: ngMocksMockConfig;

  public constructor(
    injector: Injector | null = null,
    ngControl: any | null = null, // NgControl
  ) {
    const mockOf = (this.constructor as any).mockOf;
    coreDefineProperty(this, '__ngMocks', true);
    coreDefineProperty(this, '__ngMocksInjector', injector);
    coreDefineProperty(this, '__ngMocksCtor', this.constructor);
    // Form proxies set flags for this instance only.
    coreDefineProperty(this, '__ngMocksConfig', Object.create(this.__ngMocksConfig));
    for (const key of this.__ngMocksConfig.queryScanKeys || /* istanbul ignore next */ []) {
      coreDefineProperty(this, `__ngMocksVcr_${key}`, undefined);
    }
    // istanbul ignore else
    if (funcIsMock(this)) {
      applyFormProxies(this, ngControl, injector);
      applyInputs(this);
      applyOutputs(this);
      // Inherited host metadata must not replace a signal or an output.
      applyProps(this, this.__ngMocksConfig.hostBindings ?? []);
      applyMethods(this, this.__ngMocksConfig.hostListeners ?? []);
      applyPrototype(this, Object.getPrototypeOf(this));
      const properties: Array<string | symbol> = [];
      const methods = helperMockService.extractMethodsFromPrototype(mockOf.prototype, properties);
      applyMethods(this, methods);
      applyProps(this, properties);
    }

    // Angular's injector profiler reads instance.constructor. Leave the unresolved
    // template on the source class while retaining instanceof for the mock.
    if (isComponentPending(mockOf) && !Object.prototype.hasOwnProperty.call(this, 'constructor')) {
      coreDefineProperty(this, 'constructor', this.constructor);
    }
    Object.setPrototypeOf(this, mockOf.prototype);

    // Include generated pipe methods in the baseline before user callbacks run.
    this.__ngMocksConfig.init?.(this);
    applyOverrides(this, mockOf, injector ?? undefined);
    rememberConstructed(this);
    getSpyCache()?.track(this, injector);
    // Declaration providers are created lazily by Angular during render. Register the fully prepared
    // mock instance here so a previous TestBed.inject seed can replay its overrides onto it.
    resolveMockDeclaration(mockOf, this);
  }
}

coreDefineProperty(Mock, 'parameters', [
  [Injector, new Optional()],
  [coreForm.NgControl || /* istanbul ignore next */ (() => undefined), new Optional(), new Self()],
]);
