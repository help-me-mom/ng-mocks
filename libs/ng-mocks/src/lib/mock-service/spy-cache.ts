import { TemplateRef, ViewContainerRef } from '@angular/core';

import { isReference, ownKeys, readField } from '../common/core.helpers';
import { readMockOf } from '../common/func.get-source-of-mock';
import funcIsMock from '../common/func.is-mock';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import { getBindingMembers } from '../mock-render/func.binding';
import { getStubSetter } from '../mock-render/func.install-zoneless-input-scheduler';

import isObjectPrototype from './check.is-object-prototype';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import { getGeneratedAccessor } from './helper.mock-accessor';
import { CustomMockFunction } from './types';

// Mocks and stubs can predate the builder or come from a different package entry.
const instances = getGlobalState('spy:instances', () => new WeakMap<object, 'mock' | 'stub'>());

export const registerSpyInstance = (instance: object, kind: 'mock' | 'stub'): void => {
  // Stubbing a generated collection does not give it native storage.
  if (!instances.has(instance)) {
    instances.set(instance, kind);
  }
};

// A subclass can inherit a stub through an ordinary intermediate prototype.
const getSpyPrototype = (value: object): object | undefined => {
  let prototype = Object.getPrototypeOf(value);
  while (prototype && prototype !== Object.prototype && prototype !== Function.prototype) {
    if (instances.has(prototype)) {
      return prototype;
    }
    prototype = Object.getPrototypeOf(prototype);
  }
  return undefined;
};

const getSpyMembers = (value: object) => {
  const keys = ownKeys(value);
  let mock = instances.get(value) === 'mock';
  let prototype = getSpyPrototype(value);
  if (!prototype) {
    return { keys, mock, descriptor: Object.getOwnPropertyDescriptor };
  }

  // Only registered prototypes contribute keys. Resolve each key on the child so overrides hide inherited spies.
  const members = new Set(keys);
  while (prototype) {
    mock ||= instances.get(prototype) === 'mock';
    for (const key of ownKeys(prototype)) {
      members.add(key);
    }
    prototype = getSpyPrototype(prototype);
  }
  return { keys: members, mock, descriptor: helperExtractPropertyDescriptor };
};

const isContainer = (value: object): boolean => {
  if (typeof value === 'function') {
    return true;
  }
  const prototype = Object.getPrototypeOf(value);
  return (
    Array.isArray(value) ||
    !prototype ||
    isObjectPrototype(prototype) ||
    value instanceof Map ||
    value instanceof Set ||
    !!getSpyPrototype(value)
  );
};

// A token callback can return a rendered mock. Its constructor and view references
// lead back to Angular metadata even when the callback uses a different injector.
const declarationLinks = new Set<string | symbol>([
  'constructor',
  '__ngMocksCtor',
  '__ngMocksInjector',
  '__ngMocksRenderFallbackViews',
  '__ngContext__',
  '__element',
  '__cdr',
]);

// View Engine containers implement ViewContainerRef without inheriting its prototype.
const isViewReference = (value: object) =>
  value instanceof TemplateRef ||
  value instanceof ViewContainerRef ||
  (readField(value, '_view') && /* istanbul ignore next: View Engine only */ readField(value, '_elDef'));

const visitMembers = (value: object, visit: (child: unknown) => void): void => {
  const { keys, mock, descriptor: getDescriptor } = getSpyMembers(value);
  const declaration = funcIsMock(value) && readMockOf(readField(value, '__ngMocksCtor'));
  // Collection entries have no own descriptors. Bypass any user-defined iteration methods.
  // Generated collection mocks and their children lack native storage.
  if (!mock && value instanceof Map) {
    Map.prototype.forEach.call(value, (item: unknown, key: unknown) => {
      visit(key);
      visit(item);
    });
  } else if (!mock && value instanceof Set) {
    Set.prototype.forEach.call(value, visit);
  }
  for (const key of keys) {
    // A callback can have its own mock members. Leave its prototype alone.
    if (typeof value === 'function' && key === 'prototype') {
      continue;
    }
    if (
      declaration &&
      (declarationLinks.has(key) || (typeof key === 'string' && key.indexOf('ngMocksRender_') === 0))
    ) {
      continue;
    }
    const descriptor = getDescriptor(value, key);
    if (descriptor) {
      const members = getBindingMembers(value, key, descriptor);
      visit(members.value);
      visit(members.get);
      visit(getStubSetter(members.set));
    }
  }
};

export const createSpyCache = () => {
  type SpyFactory = CustomMockFunction | undefined;
  const generated = new WeakMap<object, SpyFactory>();
  const delegates = new WeakMap<object, object>();
  const retained = new Set<SpyFactory>();
  let opaque = false;

  const matches = (factory: SpyFactory): boolean =>
    !opaque && (retained.size === 0 || (retained.size === 1 && retained.has(factory)));

  const register = (mock: object, factory?: SpyFactory): void => {
    generated.set(mock, factory);
  };

  const trackChildren = (instance: object, injector?: object | null): void => {
    // Set iteration includes newly discovered members and visits each reference once.
    const pending = new Set([instance]);
    const enqueue = (child: unknown) => {
      if (isReference(child)) {
        pending.add(child);
      }
    };
    // Follow nested containers on a service, stopping at unrelated class dependencies.
    const fields = new Set<object>();
    const inspectField = (child: unknown) => {
      if (!isReference(child) || pending.has(child)) {
        return;
      }
      if (
        instances.has(child) ||
        generated.has(child) ||
        delegates.has(child) ||
        getGeneratedAccessor(child) ||
        getSpyPrototype(child)
      ) {
        pending.add(child);
      } else if (isContainer(child)) {
        fields.add(child);
      }
    };
    for (const value of pending) {
      // The injector belongs to Angular. Its records include unrelated services and views.
      if (value === injector) {
        continue;
      }
      if (typeof value === 'function') {
        if (generated.has(value)) {
          retained.add(generated.get(value));
        }
        enqueue(delegates.get(value));
        enqueue(getGeneratedAccessor(value)?.value);
      }
      const container = instances.has(value) || isContainer(value);
      // Template tokens and projected queries both lead back to the entire declaration view.
      if (!container && isViewReference(value)) {
        continue;
      }
      if (value === instance || container) {
        visitMembers(value, enqueue);
      } else {
        fields.add(value);
        for (const field of fields) {
          visitMembers(field, inspectField);
        }
        fields.clear();
      }
    }
  };

  const track = (instance: unknown, injector?: object | null): void => {
    if (isReference(instance)) {
      try {
        trackChildren(instance, injector);
      } catch {
        // A proxy can hide generated methods. Rebuild instead of rejecting an otherwise usable value.
        opaque = true;
      }
    }
  };

  return { delegates, matches, register, track };
};

export type SpyCache = ReturnType<typeof createSpyCache>;

export const getSpyCache = (): SpyCache | undefined => ngMocksUniverse.global.get('builder:config')?.spies;
