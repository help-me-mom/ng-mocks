import { ChangeDetectionStrategy, Component, Directive, ViewChild } from '@angular/core';
import * as angularCore from '@angular/core';

import coreConfig from '../common/core.config';
import coreDefineProperty from '../common/core.define-property';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { DirectiveIo, Type } from '../common/core.types';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import funcGetType from '../common/func.get-type';
import ngMocksUniverse from '../common/ng-mocks-universe';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';
import collectDeclarations from '../resolve/collect-declarations';

import funcGenerateTemplate from './func.generate-template';

const generateWrapperOutput =
  (instance: any) =>
  (prop: keyof any, event: any): void => {
    if (typeof instance[prop] === 'function') {
      return instance[prop](event);
    }
    if (instance[prop] && typeof instance[prop] === 'object' && typeof instance[prop].emit === 'function') {
      return instance[prop].emit(event);
    }
    if (instance[prop] && typeof instance[prop] === 'object' && typeof instance[prop].next === 'function') {
      return instance[prop].next(event);
    }

    instance[prop] = event;
  };

const getInputSignalNode = (value: any): any => {
  for (const symbol of Object.getOwnPropertySymbols(value)) {
    const node = value[symbol];
    if (
      node &&
      typeof node === 'object' &&
      'transformFn' in node &&
      typeof node.applyValueToInputSignal === 'function'
    ) {
      return node;
    }
  }

  return undefined;
};

interface HostSignal {
  directive: Type<unknown>;
  name: string;
  query: `__ngMocksHost${number}`;
}

const generateWrapperComponent = ({
  bindings,
  hostSignals,
  options,
  inputs,
  signalInputs,
  template,
}: {
  bindings: undefined | null | unknown[];
  hostSignals: Map<string, HostSignal>;
  inputs: string[];
  options: Component;
  signalInputs: Map<string, string>;
  template: Type<unknown> | string;
}) => {
  class MockRenderComponent {
    protected __ngMocksPoint?: Record<string, unknown>;
    [query: HostSignal['query']]: Record<string, unknown> | undefined;

    public constructor() {
      // Angular assigns the query result later; keep it out of fixture snapshots.
      coreDefineProperty(this, '__ngMocksPoint', undefined);
      for (const { query } of hostSignals.values()) {
        coreDefineProperty(this, query, undefined);
      }
      coreDefineProperty(this, '__ngMocksOutput', generateWrapperOutput(this));

      // The getter helps to remove the __ngContext__ attribute from <mock-render> tag.
      // It helps with snapshot assertions.
      // @see https://github.com/help-me-mom/ng-mocks/issues/3811
      let ngContext = 0;
      helperDefinePropertyDescriptor(this, '__ngContext__', {
        get: () => ngContext,
        set: (newValue: any) => (ngContext = newValue),
        enumerable: false,
      });

      if (!bindings) {
        for (const input of inputs) {
          const host = hostSignals.get(input);
          const field = signalInputs.get(input);
          let initialized = !field && !host;
          let restoreTransform: (() => void) | undefined;
          let value: any = null;
          helperDefinePropertyDescriptor(this, input, {
            get: () => {
              if (!initialized) {
                const targetInput = host ? this[host.query]?.[host.name] : this.__ngMocksPoint?.[field!];
                const signalNode = typeof targetInput === 'function' ? getInputSignalNode(targetInput) : undefined;

                if (!signalNode) {
                  return value;
                }

                try {
                  value = (angularCore as any).untracked(targetInput);
                  const transform = signalNode.transformFn;
                  // Angular applies input transforms to bound values, but not
                  // to the signal's own initializer. Bypass only the initial
                  // wrapper write, then restore the original transform.
                  restoreTransform = () => {
                    signalNode.transformFn = transform;
                    restoreTransform = undefined;
                  };
                  signalNode.transformFn = (newValue: any) => {
                    restoreTransform!();

                    return newValue;
                  };
                  initialized = true;
                } catch {
                  // Required signal inputs do not have an initial value.
                  initialized = true;
                }
              }

              return value;
            },
            set: (newValue: any) => {
              // An explicit write can replace an initializer read before the first check.
              restoreTransform?.();
              initialized = true;
              value = newValue;
            },
          });
        }

        // Original signal names share the public binding so the component
        // mirror cannot replace the rendered signal with a binding value.
        for (const [input, name] of signalInputs) {
          if (Object.getOwnPropertyDescriptor(this, name)) {
            continue;
          }
          helperDefinePropertyDescriptor(this, name, {
            get: () => (this as any)[input],
            set: (value: any) => ((this as any)[input] = value),
          });
        }
      }
    }
  }

  if (signalInputs.size > 0) {
    ViewChild(template, { static: true })(MockRenderComponent.prototype, '__ngMocksPoint');
  }
  for (const { directive, query } of hostSignals.values()) {
    ViewChild(directive, { static: true })(MockRenderComponent.prototype, query);
  }

  // A16: adding unique property.
  coreDefineProperty(MockRenderComponent.prototype, `__ngMocks_index_${ngMocksUniverse.index()}`, undefined, false);
  Component(options)(MockRenderComponent);

  return MockRenderComponent;
};

const generateWrapperDirective = ({ selector, options }: any) => {
  class MockRenderDirective {}
  Directive({
    selector,
    standalone: false,
    providers: options.providers,
  })(MockRenderDirective);

  return MockRenderDirective;
};

const getCache = () => {
  const caches: Array<Type<any> & Record<'cacheKey', any[]>> = ngMocksUniverse.config.get('MockRenderCaches') ?? [];
  if (caches.length === 0) {
    ngMocksUniverse.config.set('MockRenderCaches', caches);
  }

  return caches;
};

const checkCache = (caches: Array<Type<any> & Record<'cacheKey', any[]>>, cacheKey: any[]): undefined | Type<any> => {
  for (const cache of caches) {
    if (cache.cacheKey.length !== cacheKey.length) {
      continue;
    }
    let isValid = true;
    for (let i = 0; i < cacheKey.length; i += 1) {
      if (cache.cacheKey[i] !== cacheKey[i]) {
        isValid = false;
        break;
      }
    }
    if (isValid) {
      return cache;
    }
  }

  return undefined;
};

const getPublicNames = (definitions: DirectiveIo[]): string[] => {
  // A single public binding can target the declaration and one or more hosts.
  const result = new Set<string>();
  for (const definition of definitions) {
    const { name, alias } = funcDirectiveIoParse(definition);
    result.add(alias || name);
  }

  return [...result];
};

const getSignalInputBindings = (inputs: DirectiveIo[]): Map<string, string> => {
  const result = new Map<string, string>();
  for (const definition of inputs) {
    const { name, alias, isSignal } = funcDirectiveIoParse(definition);
    if (isSignal) {
      result.set(alias || name, name);
    }
  }

  return result;
};

const addHostSignals = (hosts: Map<string, HostSignal>, directive: Type<unknown>, inputs: string[]): void => {
  // Exposures refer to public input names on the host directive.
  const signals = getSignalInputBindings(coreReflectDirectiveResolve(directive).inputs!);
  for (const exposed of inputs) {
    const { name, alias } = funcDirectiveIoParse(exposed);
    const field = signals.get(name);
    if (field) {
      hosts.set(alias || name, { directive, name: field, query: `__ngMocksHost${hosts.size}` });
    }
  }
};

const getWrapperInputs = (inputBindings: string[], bindings: undefined | null | any[]): string[] => {
  if (!bindings) {
    return inputBindings;
  }

  return inputBindings.filter(input => bindings.indexOf(input) !== -1);
};

export default (
  template: any,
  meta: Directive,
  bindings: undefined | null | any[],
  flags: Record<keyof any, any>,
): Type<any> => {
  const caches = getCache();

  // Section lengths keep identical entries in different scopes distinct.
  const cacheKey = [
    template,
    bindings?.length,
    flags.providers?.length,
    flags.viewProviders?.length,
    ...(bindings ?? [null]),
    ...(flags.providers ?? [null]),
    ...(flags.viewProviders ?? [null]),
  ];
  let ctor = checkCache(caches, cacheKey);
  if (ctor) {
    return ctor;
  }

  const inputs = meta.inputs ? [...meta.inputs] : [];
  const outputs = meta.outputs ? [...meta.outputs] : [];
  const signalInputs = getSignalInputBindings(inputs);
  const hostSignals = new Map<string, HostSignal>();
  // Nested hosts can expose bindings even when the intermediate directive has none.
  const hosts = new Set();
  const addHosts = (directives: Directive['hostDirectives']): void => {
    for (const host of directives ?? []) {
      if (hosts.has(host)) {
        continue;
      }
      hosts.add(host);
      const directive = funcGetType(host);
      addHosts(collectDeclarations(directive).hostDirectives);
      if (typeof host !== 'object') {
        continue;
      }
      if (host.inputs) {
        inputs.push(...host.inputs);
        if (!bindings) {
          addHostSignals(hostSignals, directive, host.inputs);
        }
      }
      if (host.outputs) {
        outputs.push(...host.outputs);
      }
    }
  };
  addHosts(meta.hostDirectives);

  const inputBindings = getPublicNames(inputs);
  const wrapperInputs = getWrapperInputs(inputBindings, bindings);
  const mockTemplate = funcGenerateTemplate(template, {
    selector: meta.selector,
    inputs: wrapperInputs,
    outputs: getPublicNames(outputs),
    bindings,
  });
  const options: Component = {
    // The MockRender wrapper is driven by fixture.detectChanges(), so it must stay
    // checkable even when the rendered declaration itself uses OnPush.
    changeDetection: ChangeDetectionStrategy.Default,
    // The wrapper owns binding values, while the rendered declaration owns
    // signal metadata and transforms. Keeping these inputs ordinary lets
    // ComponentRef.setInput feed the generated template without transforming twice.
    inputs: wrapperInputs,
    providers: flags.providers,
    selector: 'mock-render',
    template: mockTemplate,
    viewProviders: flags.viewProviders,
    standalone: false,
  };

  ctor = generateWrapperComponent({
    bindings,
    hostSignals,
    inputs: wrapperInputs,
    options,
    signalInputs,
    template,
  });
  coreDefineProperty(ctor, 'cacheKey', cacheKey);
  coreDefineProperty(ctor, 'inputBindings', inputBindings);
  coreDefineProperty(ctor, 'tpl', mockTemplate);

  if (meta.selector && options.providers) {
    const dir = generateWrapperDirective({ ...meta, bindings, options });
    coreDefineProperty(ctor, 'providers', dir);
  }

  caches.unshift(ctor as any);
  caches.splice(ngMocksUniverse.global.get('mockRenderCacheSize') ?? coreConfig.mockRenderCacheSize);

  return ctor;
};
