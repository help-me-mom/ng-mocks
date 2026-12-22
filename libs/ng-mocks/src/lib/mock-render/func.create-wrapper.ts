import { ChangeDetectionStrategy, Component, Directive, ElementRef, getDebugNode, ViewChild } from '@angular/core';
import * as angularCore from '@angular/core';

import coreConfig from '../common/core.config';
import coreDefineProperty from '../common/core.define-property';
import { getInputSignalNode } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import coreReflectPipeResolve from '../common/core.reflect.pipe-resolve';
import { DirectiveIo, Type } from '../common/core.types';
import funcDirectiveIoParse, { findBinding } from '../common/func.directive-io-parse';
import { getRenderDeclaration } from '../common/func.get-registered-declaration';
import { getSourceOfMock } from '../common/func.get-source-of-mock';
import funcGetType from '../common/func.get-type';
import { isNgDef } from '../common/func.is-ng-def';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import { getPointDirective } from '../mock-helper/crawl/crawl-by-declaration';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import resolveHostDirectives from '../resolve/resolve-host-directives';
import resolvePublicBindings from '../resolve/resolve-public-bindings';

import { markBinding, wrapperFields } from './func.binding';
import captureInitialBinding, { rememberInitialBinding, resetInitialBinding } from './func.capture-initial-binding';
import funcGenerateTemplate from './func.generate-template';
import {
  addInitialAliases,
  InitialAliases,
  installInitialAliases,
  prependInitialAliases,
} from './func.initial-aliases';
import { installInputMirror } from './func.install-prop-reader';
import generateWrapperOutput, { clearOutputValue } from './func.output-binding';
import { getInputBindings, getPublicNames, getRenderBindings, getTemplateSelector } from './func.reflect-template';

interface HostSignal {
  directive: Type<unknown>;
  input: string;
  name: string;
  query: `__ngMocksHost${number}`;
}

// A cached wrapper can outlive a change between a source and its mock.
// Refresh the actual owners on each render without changing the generated template.
const signalTargets = getGlobalState(
  'render:signalTargets',
  () => new WeakMap<Type<unknown>, { template: Type<unknown>; hosts: HostSignal[] }>(),
);

// A signal initializer has already been converted to the input's read type.
const preserveSignalInitializer = (
  node: { transformFn?: (value: unknown) => unknown },
  initial: unknown,
  useInitial: () => boolean,
) => {
  const transform = node.transformFn;
  const restore = () => {
    node.transformFn = transform;
  };
  node.transformFn = value => {
    restore();
    if (!useInitial()) {
      return node.transformFn ? node.transformFn(value) : value;
    }
    return initial;
  };
  return restore;
};

interface WrapperConfig {
  aliases: InitialAliases;
  directInputs?: string[];
  bindings: undefined | null | unknown[];
  hostSignals: HostSignal[];
  inputs: Map<string, number>;
  options: Component;
  signalInputs: Map<string, string>;
  signalTarget?: string;
}

const generateWrapperComponent = (config: WrapperConfig) => {
  const { aliases, bindings, hostSignals, options, inputs, signalInputs, signalTarget } = config;

  class MockRenderComponent {
    protected __ngMocksPoint?: Record<string, unknown>;
    [query: HostSignal['query']]: Record<string, unknown> | undefined;

    // A provider can share the input owner's token. Read the actual bindings on the queried element.
    protected set __ngMocksSignalTarget(element: ElementRef | undefined) {
      const point = element && getDebugNode(element.nativeElement);
      if (point) {
        const { template, hosts } = signalTargets.get(MockRenderComponent)!;
        const [ownerInput] = signalInputs.keys();
        if (ownerInput !== undefined) {
          this.__ngMocksPoint = getPointDirective(point, template, ownerInput);
        }
        for (const { directive, input, query } of hosts) {
          this[query] = getPointDirective(point, directive, input);
        }
      }
    }

    public constructor() {
      // Keep the view, query results and output dispatcher on their own fixture.
      const internal = new Set<string | symbol>(['__ngContext__', '__ngMocksPoint', '__ngMocksOutput']);
      wrapperFields.set(this, internal);
      // Angular assigns the query result later; keep it out of fixture snapshots.
      coreDefineProperty(this, '__ngMocksPoint', undefined);
      for (const { query } of hostSignals) {
        internal.add(query);
        coreDefineProperty(this, query, undefined);
      }
      coreDefineProperty(this, '__ngMocksOutput', generateWrapperOutput(this));

      // Keep __ngContext__ out of <mock-render> snapshots (#3811).
      let ngContext = 0;
      helperDefinePropertyDescriptor(this, '__ngContext__', {
        get: () => ngContext,
        set: (newValue: any) => (ngContext = newValue),
        enumerable: false,
      });

      if (!bindings) {
        const initialAliases = installInitialAliases(this, internal, aliases);
        for (const [input, recipients] of inputs) {
          const hosts = hostSignals.filter(host => host.input === input);
          const field = signalInputs.get(input);
          let initialized = !field && hosts.length === 0;
          const restores = new Set<() => void>();
          let value: unknown = null;
          const read = () => value;
          // A parameter or a replacement getter supplies a value without calling the setter.
          const unchanged = () => Object.getOwnPropertyDescriptor(this, input)?.get === binding.get;
          const binding = {
            get: (): unknown => {
              if (initialized) {
                return value;
              }
              const deferred = initialAliases?.pending.get(input);
              const targets = hosts.map(host => this[host.query]?.[host.name]);
              if (field) {
                targets.unshift(this.__ngMocksPoint?.[field]);
              }
              for (const targetInput of targets) {
                const signalNode = getInputSignalNode(targetInput);
                if (!signalNode) {
                  continue;
                }

                try {
                  const initial = (angularCore as any).untracked(targetInput);
                  if (!initialized) {
                    value = initial;
                  }
                  // Angular writes one binding to every recipient of a shared alias.
                  // On the first write each signal must keep its own initializer.
                  if (deferred) {
                    deferred.push(() => preserveSignalInitializer(signalNode, initial, unchanged));
                  } else {
                    const restore = preserveSignalInitializer(signalNode, initial, () => {
                      restores.delete(restore);
                      if (!unchanged()) {
                        return false;
                      }
                      rememberInitialBinding(this, input, captureInitialBinding(angularCore.ɵɵgetCurrentView(), value));
                      return true;
                    });
                    restores.add(restore);
                  }
                } catch {
                  // Required signal inputs do not have an initial value.
                  value = null;
                }
                initialized = true;
              }

              // Ordinary and required inputs sharing this binding must receive null.
              if ((deferred?.length ?? restores.size) !== recipients) {
                value = null;
              }

              return value;
            },
            set: (newValue: unknown) => {
              clearOutputValue(read, input, newValue);
              initialAliases?.defaults.delete(input);
              resetInitialBinding(this, input);
              // An explicit write can replace an initializer read before the first check.
              for (const restore of restores) {
                restore();
              }
              initialized = true;
              value = newValue;
            },
          };
          initialAliases?.defaults.set(input, unchanged);
          internal.delete(input);
          helperDefinePropertyDescriptor(this, input, markBinding(binding, { read, key: input }));
        }

        // Signal fields must always expose the binding value instead of the signal instance.
        for (const [input, name] of signalInputs) {
          installInputMirror(this, name, input);
        }
      }
    }
  }

  if (signalTarget) {
    // TestBed can remove the source provider or replace the declaration after the wrapper is installed.
    ViewChild(signalTarget, { static: true, read: ElementRef })(MockRenderComponent.prototype, '__ngMocksSignalTarget');
  }

  // A16: adding unique property.
  const index = `__ngMocks_index_${ngMocksUniverse.index()}`;
  coreDefineProperty(MockRenderComponent.prototype, index, undefined, false);
  wrapperFields.set(MockRenderComponent.prototype, new Set(['__ngMocksSignalTarget', index]));
  Component(options)(MockRenderComponent);
  if (aliases.size > 0 || config.directInputs?.length) {
    prependInitialAliases(MockRenderComponent, aliases, config.directInputs);
  }

  return MockRenderComponent;
};

const generateWrapperDirective = (selector: string, providers: Directive['providers'], scope?: number) => {
  class MockRenderDirective {}
  Directive({
    selector: scope === undefined ? selector : `[ng-mocks-scope="${scope}"]`,
    // Comment anchors cannot receive attribute bindings.
    host:
      scope === undefined || selector === 'ng-template' || selector === 'ng-container'
        ? undefined
        : { '[attr.ng-mocks-scope]': 'undefined' },
    standalone: false,
    providers,
  })(MockRenderDirective);

  return MockRenderDirective;
};

export type RenderWrapper = Type<any> & {
  cacheKey: unknown[];
  inputAliases: Map<string, string>;
  inputBindings: string[];
  middleware?: Type<unknown>;
  directInputs?: string[];
  privateInputs?: Map<string, string>;
  tpl: string;
  wrapperDirective?: Type<unknown>;
};

const getCache = () => {
  const caches: RenderWrapper[] = ngMocksUniverse.config.get('MockRenderCaches') ?? [];
  if (caches.length === 0) {
    ngMocksUniverse.config.set('MockRenderCaches', caches);
  }

  return caches;
};

export const trimWrapperCache = (caches = getCache()): void => {
  caches.splice(ngMocksUniverse.global.get('mockRenderCacheSize') ?? coreConfig.mockRenderCacheSize);
};

const appendBindingKey = (
  cacheKey: unknown[],
  inputs: DirectiveIo[],
  wrapperOutputs: string[],
  hostSignals: HostSignal[],
  aliases: InitialAliases,
) => {
  // Reflection can recreate input records while a TestBed override is active.
  cacheKey.push(inputs.length, wrapperOutputs.length);
  for (let index = 0; index < inputs.length; index += 1) {
    const { name, alias, isSignal, required, transform } = funcDirectiveIoParse(inputs[index]);
    cacheKey.push(name, alias, isSignal, required, transform);
  }
  cacheKey.push(...wrapperOutputs, hostSignals.length);
  // The same exposure can forward to a different signal host or field.
  for (let index = 0; index < hostSignals.length; index += 1) {
    const { directive, input, name } = hostSignals[index];
    cacheKey.push(getSourceOfMock(directive), input, name);
  }
  // An override can keep the public names but change which fields share them.
  for (const [name, groups] of aliases) {
    cacheKey.push(name, groups.length);
    for (const names of groups) {
      cacheKey.push(names.length, ...names);
    }
  }
};

const addHostInputs = (
  hosts: HostSignal[],
  aliases: InitialAliases,
  directive: Type<unknown>,
  inputs: string[],
): void => {
  // Resolve each exposure to the field on this host before grouping inherited aliases.
  const definitions = getRenderBindings(directive, coreReflectDirectiveResolve(directive), 'inputs');
  const fields: DirectiveIo[] = [];
  for (let index = 0; index < inputs.length; index += 1) {
    const { name, alias } = funcDirectiveIoParse(inputs[index]);
    const field = findBinding(definitions, name);
    if (!field) {
      continue;
    }
    fields.push({ name: field.name, alias: alias || name });
    if (field.isSignal) {
      hosts.push({ directive, input: alias || name, name: field.name, query: `__ngMocksHost${hosts.length}` });
    }
  }
  if (fields.length > 1) {
    addInitialAliases(aliases, fields);
  }
};

const getWrapperBindings = (names: string[], bindings: WrapperConfig['bindings']): string[] =>
  bindings ? names.filter(name => bindings.indexOf(name) !== -1) : names;

const matchesWrapper = (entry: RenderWrapper, cacheKey: unknown[]): boolean => {
  if (entry.cacheKey.length !== cacheKey.length) {
    return false;
  }
  for (let index = 0; index < cacheKey.length; index += 1) {
    if (entry.cacheKey[index] !== cacheKey[index]) {
      return false;
    }
  }
  return true;
};

const collectBindings = (template: Type<unknown>, meta: Directive, bindings: WrapperConfig['bindings']) => {
  const inputs = resolvePublicBindings(getRenderBindings(template, meta, 'inputs'));
  const aliases: InitialAliases = new Map();
  if (!bindings && inputs.length > 1 && ('ɵcmp' in template || 'ɵdir' in template)) {
    addInitialAliases(aliases, inputs);
  }
  const outputs = [...getRenderBindings(template, meta, 'outputs')];
  const { aliases: inputAliases, signals: signalInputs } = getInputBindings(inputs, bindings);
  const hostSignals: HostSignal[] = [];
  // Nested hosts can expose bindings even when the intermediate directive has none.
  const hosts = new Set();
  const addHosts = (directives: Directive['hostDirectives']): void => {
    for (const host of directives ?? []) {
      if (hosts.has(host)) {
        continue;
      }
      hosts.add(host);
      const directive = funcGetType(host);
      addHosts(resolveHostDirectives(directive));
      if (typeof host !== 'object') {
        continue;
      }
      if (host.inputs) {
        inputs.push(...host.inputs);
        if (!bindings) {
          addHostInputs(hostSignals, aliases, directive, host.inputs);
        }
      }
      if (host.outputs) {
        outputs.push(...host.outputs);
      }
    }
  };
  addHosts(meta.hostDirectives);
  return { aliases, hostSignals, inputAliases, inputs, outputs, signalInputs };
};

export const getRenderPipeName = (pipe: Type<unknown>): string =>
  coreReflectPipeResolve(getRenderDeclaration(pipe)).name;

export default (
  template: any,
  meta: Directive,
  bindings: undefined | null | any[],
  { providers, viewProviders }: Record<keyof any, any>,
  current?: RenderWrapper,
): RenderWrapper => {
  const caches = getCache();
  const pipeName =
    bindings && bindings.indexOf('$implicit') !== -1 && isNgDef(template, 'p')
      ? getRenderPipeName(template)
      : undefined;

  // Section lengths keep identical entries in different scopes distinct.
  const cacheKey = [
    template,
    meta.selector,
    pipeName,
    bindings?.length,
    providers?.length,
    viewProviders?.length,
    ...(bindings ?? [null]),
    ...(providers ?? [null]),
    ...(viewProviders ?? [null]),
  ];
  const { aliases, hostSignals, inputAliases, inputs, outputs, signalInputs } = collectBindings(
    template,
    meta,
    bindings,
  );
  const { names: inputBindings, recipients } = getPublicNames(inputs);
  const wrapperInputs = getWrapperBindings(inputBindings, bindings);
  const wrapperOutputs = bindings ? getWrapperBindings(getPublicNames(outputs).names, bindings) : [];
  const { selector, attribute, bound, middleware, directInputs, privateInputs } = getTemplateSelector(
    template,
    meta.selector,
    inputBindings,
    wrapperInputs,
    wrapperOutputs,
  );
  // Only a generated selector needs the specific class it extends.
  if (meta.selector && !middleware) {
    cacheKey[0] = getSourceOfMock(template);
  } else if (middleware) {
    // Another visible component can require a different host after a reset.
    cacheKey.push(selector, directInputs?.length, privateInputs?.size);
  }

  appendBindingKey(cacheKey, inputs, wrapperOutputs, hostSignals, aliases);
  const signalTarget =
    !bindings && (signalInputs.size > 0 || hostSignals.length > 0) ? '__ngMocksSignalTarget' : undefined;
  const activate = (wrapper: RenderWrapper) => {
    if (signalTarget) {
      signalTargets.set(wrapper, { template, hosts: hostSignals });
    }
    return wrapper;
  };
  // A factory still owns its wrapper when the shared cache is disabled or has evicted it.
  if (current && matchesWrapper(current, cacheKey)) {
    return activate(current);
  }
  for (const cached of caches) {
    if (matchesWrapper(cached, cacheKey)) {
      return activate(cached);
    }
  }

  // Multiple factories can install different providers for the same declaration.
  const scope = selector && !bound && providers?.length ? ngMocksUniverse.index() : undefined;
  const mockTemplate = funcGenerateTemplate(template, {
    aliases,
    attribute,
    selector,
    privateInputs,
    scope,
    signalTarget,
    inputs: directInputs?.length ? wrapperInputs.filter(name => directInputs.indexOf(name) === -1) : wrapperInputs,
    outputs: wrapperOutputs,
    pipeName,
  });
  const options: Component = {
    // Let fixture.detectChanges() check the wrapper even when its child uses OnPush.
    changeDetection: ChangeDetectionStrategy.Default,
    // Keep wrapper inputs ordinary so only the rendered declaration applies signal transforms.
    inputs: wrapperInputs,
    providers,
    selector: 'mock-render',
    template: mockTemplate,
    viewProviders,
    standalone: false,
  };

  const ctor = generateWrapperComponent({
    aliases,
    directInputs,
    bindings,
    hostSignals,
    inputs: recipients,
    options,
    signalInputs,
    signalTarget,
  }) as RenderWrapper;
  coreDefineProperty(ctor, 'cacheKey', cacheKey);
  coreDefineProperty(ctor, 'inputAliases', inputAliases);
  coreDefineProperty(ctor, 'inputBindings', inputBindings);
  coreDefineProperty(ctor, 'tpl', mockTemplate);
  coreDefineProperty(ctor, 'middleware', middleware);
  if (directInputs?.length) {
    coreDefineProperty(ctor, 'directInputs', directInputs);
  }
  if (privateInputs) {
    coreDefineProperty(ctor, 'privateInputs', privateInputs);
  }

  // View Engine needs a declaration for the generated tag even when its attributes match.
  if (selector && (bound || scope !== undefined)) {
    coreDefineProperty(ctor, 'wrapperDirective', generateWrapperDirective(selector, options.providers, scope));
  }

  caches.unshift(ctor);
  trimWrapperCache(caches);

  return activate(ctor);
};
