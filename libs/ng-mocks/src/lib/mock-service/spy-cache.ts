import { TemplateRef, ViewContainerRef } from '@angular/core';

import { isReference, ownKeys, readField } from '../common/core.helpers';
import { readMockOf } from '../common/func.get-source-of-mock';
import funcIsMock from '../common/func.is-mock';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import { getBindingMembers } from '../mock-render/func.binding';
import { replacements } from '../mock-render/func.binding-values';
import { getStubSetter } from '../mock-render/func.install-zoneless-input-scheduler';

import isObjectPrototype, { getConstructorPrototype } from './check.is-object-prototype';
import helperExtractPropertyDescriptor from './helper.extract-property-descriptor';
import { getGeneratedAccessor } from './helper.mock-accessor';
import { CustomMockFunction } from './types';

// Mocks and stubs can predate the builder or come from a different package entry.
type SpyInstance = 'mock' | 'stub' | Set<string | symbol>;
const instances = getGlobalState('spy:instances', () => new WeakMap<object, SpyInstance>());

export const registerSpyInstance = (instance: object, kind: 'mock' | 'stub', key?: string | symbol): void => {
  // Stubbing a generated collection does not give it native storage.
  const known = instances.get(instance);
  if (key !== undefined && known !== 'mock') {
    const members = known instanceof Set ? known : new Set<string | symbol>();
    members.add(key);
    instances.set(instance, members);
  } else if (!known) {
    instances.set(instance, kind);
  }
};

export const isMockedMember = (instance: object, key: string | symbol): boolean => {
  const known = instances.get(instance);
  return known === 'mock' || (known instanceof Set && known.has(key));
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

const canRetainMock = (value: object) => {
  if (typeof value !== 'function') {
    return 'subscribe' in value || 'then' in value;
  }
  // A custom prototype can carry unrelated methods. Only follow the callback itself.
  const prototype = getConstructorPrototype(value);
  return !prototype || readField(prototype, 'constructor') === value;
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

type Visitor = (child: unknown) => void;

const visitMembers = (value: object, visit: Visitor, visitAccessor: Visitor): void => {
  // Binary buffers have an own property for every index. Keep explicit stubs discoverable.
  if (ArrayBuffer.isView(value) && !instances.has(value)) {
    return;
  }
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
      visitAccessor(members.get);
      visitAccessor(getStubSetter(members.set));
    }
  }
};

export const createSpyCache = () => {
  type Created = Map<unknown, { owner: object; key: string | symbol } | undefined>;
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
    const created = cache.customizing;
    // Set iteration includes newly discovered members and visits each reference once.
    const pending = new Set<object>();
    const enqueue = (child: unknown) => {
      if (isReference(child)) {
        pending.add(child);
      }
    };
    const enqueueCreated = (mocks: Created) => {
      // Inherited methods were resolved on the final instance, including overrides.
      const prototype = getSpyPrototype(instance);
      for (const [mock, member] of mocks) {
        // A direct assignment can wrap the old spy. An explicit stub replaces it.
        if ((member?.owner ?? mock) !== prototype && (!member || !replacements.get(member.owner)?.has(member.key))) {
          enqueue(mock);
        }
      }
      mocks.clear();
    };
    // A callback, getter or async result can retain a mock in a closure.
    const enqueueValue = (value: unknown) => {
      enqueue(value);
      if (created?.size && isReference(value) && canRetainMock(value)) {
        enqueueCreated(created);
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
        enqueueValue(child);
      } else if (isContainer(child)) {
        fields.add(child);
      }
    };
    enqueueValue(instance);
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
      const container = instances.get(value) === 'mock' || isContainer(value);
      // Template tokens and projected queries both lead back to the entire declaration view.
      if (!container && isViewReference(value)) {
        continue;
      }
      // Stubbing a public member still leaves the client's private fields opaque.
      if (!container && created?.size) {
        enqueueCreated(created);
      }
      if (value === instance || container || instances.has(value)) {
        visitMembers(value, enqueueValue, typeof value === 'function' ? enqueue : enqueueValue);
      } else {
        fields.add(value);
        for (const field of fields) {
          visitMembers(field, inspectField, enqueueValue);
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

  const cache = {
    delegates,
    matches,
    register,
    track,
    resolving: false,
    customizing: undefined as Created | undefined,
  };
  return cache;
};

export type SpyCache = ReturnType<typeof createSpyCache>;

export const getSpyCache = (): SpyCache | undefined => ngMocksUniverse.global.get('builder:config')?.spies;

// Track only the mock or stub itself. An application factory can retain it
// without going through TestBed.inject, including during another callback.
export const trackFactoryMock = (instance: unknown, owner = instance) => {
  const spies = getSpyCache();
  if (spies?.customizing) {
    // A later override can replace a temporary stub. Check its owner after customization.
    spies.customizing.set(owner, undefined);
  } else if (spies?.resolving) {
    spies.track(instance);
  }
};
