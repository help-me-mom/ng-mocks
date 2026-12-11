import { ChangeDetectionStrategy, Component, Directive, ViewChild } from '@angular/core';
import * as angularCore from '@angular/core';

import coreConfig from '../common/core.config';
import coreDefineProperty from '../common/core.define-property';
import { DirectiveIo, Type } from '../common/core.types';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import ngMocksUniverse from '../common/ng-mocks-universe';
import helperDefinePropertyDescriptor from '../mock-service/helper.define-property-descriptor';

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

const generateWrapperComponent = ({ bindings, options, inputs, signalInputs, template }: any) => {
  class MockRenderComponent {
    protected __ngMocksPoint?: Record<string, unknown>;

    public constructor() {
      // Angular assigns the query result later; keep it out of fixture snapshots.
      coreDefineProperty(this, '__ngMocksPoint', undefined);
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
          let initialized = !signalInputs[input];
          let value: any = null;
          helperDefinePropertyDescriptor(this, input, {
            get: () => {
              if (!initialized) {
                const targetInput = this.__ngMocksPoint?.[signalInputs[input]];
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
                  signalNode.transformFn = (newValue: any) => {
                    signalNode.transformFn = transform;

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
              initialized = true;
              value = newValue;
            },
          });
        }

        // Original signal names share the public binding so the component
        // mirror cannot replace the rendered signal with a binding value.
        for (const input of Object.keys(signalInputs)) {
          const name = signalInputs[input];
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

  if (Object.keys(signalInputs).length > 0) {
    ViewChild(template, { static: true })(MockRenderComponent.prototype, '__ngMocksPoint');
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

const getInputBindings = (inputs: DirectiveIo[]): string[] => {
  const result: string[] = [];
  for (const definition of inputs) {
    const { name, alias } = funcDirectiveIoParse(definition);
    result.push(alias || name);
  }

  return result;
};

const getSignalInputBindings = (inputs: DirectiveIo[]): Record<string, string> => {
  const result: Record<string, string> = {};
  for (const definition of inputs) {
    const { name, alias, isSignal } = funcDirectiveIoParse(definition);
    if (isSignal) {
      result[alias || name] = name;
    }
  }

  return result;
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
  if (meta.hostDirectives) {
    for (const hostDirective of meta.hostDirectives) {
      if (typeof hostDirective !== 'object' || !hostDirective.directive) {
        continue;
      }

      if (hostDirective.inputs) {
        inputs.push(...hostDirective.inputs);
      }
      if (hostDirective.outputs) {
        outputs.push(...hostDirective.outputs);
      }
    }
  }

  const inputBindings = getInputBindings(inputs);
  const signalInputs = getSignalInputBindings(inputs);
  const wrapperInputs = getWrapperInputs(inputBindings, bindings);
  const mockTemplate = funcGenerateTemplate(template, { selector: meta.selector, inputs, outputs, bindings });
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
