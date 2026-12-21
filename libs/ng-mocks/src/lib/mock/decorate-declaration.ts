import { Component, Directive, NgModule, ViewChild } from '@angular/core';

import { AnyType, DirectiveIo, Type } from '../common/core.types';
import decorateInputs from '../common/decorate.inputs';
import decorateMock from '../common/decorate.mock';
import decorateOutputs from '../common/decorate.outputs';
import decorateQueries from '../common/decorate.queries';
import funcDirectiveIoBuild from '../common/func.directive-io-build';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import { withMockResolver } from '../common/func.resolve-module-entry';
import { ngMocksMockConfig } from '../common/mock';
import { getModuleResolutionStore } from '../common/ng-mocks-module-resolutions';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { snapshotConfig } from '../mock-builder/config';
import mockNgDef from '../mock-module/mock-ng-def';
import helperMockService from '../mock-service/helper.mock-service';
import resolveHostDirectives from '../resolve/resolve-host-directives';

import cloneProviders from './clone-providers';
import getMockBindings, { reserveProperty } from './get-mock-bindings';

const buildConfig = (
  source: AnyType<any>,
  meta: {
    inputs?: Array<DirectiveIo>;
    outputs?: Array<DirectiveIo>;
    providers?: NgModule['providers'];
    queries?: Record<string, ViewChild>;
  },
  setControlValueAccessor: boolean,
) => {
  const config = ngMocksUniverse.config.get(source);

  return {
    // Cached declarations can outlive a render default. Keep the builder's own options.
    get config() {
      return { ...snapshotConfig(ngMocksUniverse.getConfigMock().get(source)), ...config };
    },
    stub: config?.defValue,
    inputs: meta.inputs,
    outputs: meta.outputs,
    queryScanKeys: [],
    setControlValueAccessor: setControlValueAccessor,
  };
};

const getMockOutputs = (
  inputs: DirectiveIo[] = [],
  outputs: DirectiveIo[] = [],
  properties: Set<string | symbol>,
): DirectiveIo[] => {
  const emitters = new Map<string, string>();
  return outputs.map(output => {
    const { name, alias } = funcDirectiveIoParse(output);
    const publicName = alias || name;
    const model = inputs.some(input => {
      const parsed = funcDirectiveIoParse(input);

      return parsed.isSignal && parsed.name === name && `${parsed.alias || parsed.name}Change` === publicName;
    });

    if (!model) {
      return output;
    }

    // A real model stores its input and output on one signal. Mock inputs use
    // input signals, so only the mock needs a separate Change EventEmitter.
    const property = emitters.get(name) ?? reserveProperty(properties, publicName);
    emitters.set(name, property);

    return funcDirectiveIoBuild({ name: property, alias: publicName });
  });
};

export default <T extends Component & Directive>(
  source: AnyType<any>,
  mock: Type<unknown>,
  meta: Component &
    Directive &
    NgModule & {
      hostBindings?: Array<[string, any]>;
      hostListeners?: Array<[string, any, any]>;
      hostDirectives?: Array<AnyType<any> | { directive: AnyType<any> }>;
      imports?: any[];
      standalone?: boolean;
    },
  params: T,
): Component & Directive =>
  withMockResolver(() => {
    const options: T & { imports?: any[]; hostDirectives?: any[]; standalone?: boolean } = {
      ...params,
    };

    if (meta.exportAs !== undefined) {
      options.exportAs = meta.exportAs;
    }
    if (meta.selector !== undefined) {
      options.selector = meta.selector;
    }
    // istanbul ignore else
    if (meta.standalone !== undefined) {
      options.standalone = meta.standalone;
    }

    if (meta.imports) {
      const [, { imports }, resolutions] = mockNgDef({ imports: meta.imports, skipExports: true });
      // A late override of a standalone import must follow the same child selections.
      getModuleResolutionStore().generated.set(mock, resolutions);
      if (imports?.length) {
        options.imports = imports as never;
      }
    }

    const hosts = resolveHostDirectives(source, true);
    if (hosts) {
      const [, { hostDirectives }] = mockNgDef({ hostDirectives: hosts, skipExports: true });
      if (hostDirectives?.length) {
        options.hostDirectives = hostDirectives;
      }
    }

    const { setControlValueAccessor, providers, viewProviders } = cloneProviders(
      source,
      mock,
      meta,
      ngMocksUniverse.config.get('mockNgDefResolver'),
    );
    options.providers = providers;
    if (viewProviders.length > 0) {
      options.viewProviders = viewProviders;
    }

    const properties: Array<string | symbol> = [
      ...Object.keys(meta.queries || {}),
      ...(meta.hostBindings || []).map(([name]) => name),
      ...(meta.hostListeners || []).map(([name]) => name),
    ];
    const methods = helperMockService.extractMethodsFromPrototype(source.prototype, properties);
    const reserved = new Set([
      ...properties,
      ...methods,
      ...[...(meta.inputs ?? []), ...(meta.outputs ?? [])].map(value => funcDirectiveIoParse(value).name),
    ]);
    const outputs = getMockOutputs(meta.inputs, meta.outputs, reserved);
    const config: ngMocksMockConfig = buildConfig(
      source,
      { ...meta, outputs },
      setControlValueAccessor ?? methods.indexOf('writeValue') !== -1,
    );
    decorateMock(mock, source, config);

    // istanbul ignore else
    if (meta.queries) {
      decorateInputs(mock, getMockBindings(source, mock, meta.inputs!, 'inputs', reserved), Object.keys(meta.queries));
    }
    decorateOutputs(mock, getMockBindings(source, mock, outputs, 'outputs', reserved));
    config.queryScanKeys = decorateQueries(mock, meta.queries);

    config.hostBindings = [];
    for (const [key] of meta.hostBindings || /* istanbul ignore next */ []) {
      // mock declarations should not have side effects based on host bindings.
      // HostBinding(...args)(mock.prototype, key);
      if (config.hostBindings.indexOf(key) === -1) {
        config.hostBindings.push(key);
      }
    }

    config.hostListeners = [];
    for (const [key] of meta.hostListeners || /* istanbul ignore next */ []) {
      // mock declarations should not have side effects based on host bindings.
      // HostListener(...args)(mock.prototype, key);
      if (config.hostListeners.indexOf(key) === -1) {
        config.hostListeners.push(key);
      }
    }

    return options;
  });
