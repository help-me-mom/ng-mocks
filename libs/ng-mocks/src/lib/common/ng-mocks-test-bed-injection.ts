import { Injector } from '@angular/core';
import { getTestBed, TestBedStatic } from '@angular/core/testing';

import { prepareTestBedRead } from '../mock-helper/mock-helper.faster-overrides';
import helperCreateClone from '../mock-service/helper.create-clone';
import { getSpyCache, SpyCache } from '../mock-service/spy-cache';

import coreDefineProperty from './core.define-property';
import { getTestBedInjector } from './core.helpers';
import { rememberInjectedDeclaration } from './ng-mocks-injected-declarations';
import { getGlobalState } from './ng-mocks-universe';

type NgMocksTestBed = TestBedStatic & {
  get?: (token: any, ...args: any[]) => any;
  inject?: (token: any, ...args: any[]) => any;
  ngMocksGetInstalled?: boolean;
  ngMocksInjectInstalled?: boolean;
  ngMocksCreateInstalled?: boolean;
};

const observed = getGlobalState('spy:injectors', () => new Map<Injector, () => void>());

export const resetSpyInjectors = () => {
  for (const restore of observed.values()) {
    restore();
  }
  observed.clear();
};

// Injector.get can outlive the TestBed call that returned the module injector.
export const observeSpyInjector = (injector: Injector, spies: SpyCache) => {
  if (observed.has(injector)) {
    return;
  }
  const descriptor = Object.getOwnPropertyDescriptor(injector, 'get');
  const get = injector.get;
  const observe = function (this: Injector, ...args: Parameters<Injector['get']>) {
    const previous = spies.resolving;
    const customizing = spies.customizing;
    spies.resolving = true;
    spies.customizing = undefined;
    try {
      return get.apply(this, args);
    } finally {
      spies.customizing = customizing;
      spies.resolving = previous;
    }
  };
  coreDefineProperty(injector, 'get', observe, true);
  observed.set(injector, () => {
    // Angular may have already destroyed the injector and removed its runtime mock hook.
    if (injector.get !== observe) {
      return;
    }
    if (descriptor) {
      Object.defineProperty(injector, 'get', descriptor);
    } else {
      delete (injector as Partial<Injector>).get;
    }
  });
};

// The first request also creates the injector. Limit tracking to its synchronous work.
const resolve = (request: () => unknown) => {
  prepareTestBedRead();
  const spies = getSpyCache();
  if (!spies || spies.resolving) {
    return request();
  }
  spies.resolving = true;
  try {
    return request();
  } finally {
    spies.resolving = false;
    const injector = getTestBedInjector();
    if (injector) {
      observeSpyInjector(injector, spies);
    }
  }
};

const createTestBedInjection = (original: (token: any, ...args: any[]) => any, instance: NgMocksTestBed) =>
  helperCreateClone(original, undefined, undefined, (token: any, ...args: any[]) => {
    // Tests often mutate the object returned by TestBed.inject before Angular constructs the
    // declaration instance used inside the render tree, so remember that seed for later replay.
    const result = resolve(() => original.call(instance, token, ...args));
    if (result === args[0]) {
      return result;
    }
    return rememberInjectedDeclaration(token, result);
  });

export const installTestBedInjection = (instance: NgMocksTestBed): void => {
  if (instance === getTestBed() && !instance.ngMocksCreateInstalled) {
    const create = instance.createComponent;
    coreDefineProperty(
      instance,
      'createComponent',
      (...args: Parameters<typeof create>) => resolve(() => create.apply(instance, args)),
      true,
    );
    coreDefineProperty(instance, 'ngMocksCreateInstalled', true);
  }
  if (instance.inject && !instance.ngMocksInjectInstalled) {
    coreDefineProperty(instance, 'inject', createTestBedInjection(instance.inject, instance), true);
    coreDefineProperty(instance, 'ngMocksInjectInstalled', true);
  }
  // istanbul ignore next: TestBed.get exists only on legacy Angular targets, but it must share the same seed registry.
  if (instance.get && !instance.ngMocksGetInstalled) {
    coreDefineProperty(instance, 'get', createTestBedInjection(instance.get, instance), true);
    coreDefineProperty(instance, 'ngMocksGetInstalled', true);
  }
};
