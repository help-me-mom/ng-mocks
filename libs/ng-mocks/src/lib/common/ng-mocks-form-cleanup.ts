import * as angularCore from '@angular/core';
import { Injector } from '@angular/core';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { isReference } from './core.helpers';
import { replaceMethod } from './ng-mocks-form-overrides';
import { AsyncRemovers, isOpenSubscription, observeSubscriptions } from './ng-mocks-form-subscriptions';
import type { getPendingFactories } from './ng-mocks-runtime-inject-declaration';
import { getGlobalState } from './ng-mocks-universe';

// An async lifecycle hook can resume outside Angular's view. A stored
// cleanup function or an accessor's own callback can identify its listener.
interface SetupClaim {
  assign: () => void;
  claimTeardown?: () => void;
  events?: string[];
  grouped?: Set<() => void>;
  known?: Set<unknown>;
}

export interface PendingSetup {
  claims: WeakMap<object, SetupClaim>;
  elements: WeakMap<object, Set<object>>;
  removers: AsyncRemovers;
  subscriptions?: ReturnType<typeof observeSubscriptions>;
}

export const claimGroup = (group: Set<() => void>) => {
  for (const claim of group) {
    claim();
  }
  group.clear();
};

const core: Partial<typeof angularCore> = { ...angularCore };

const destroyRefs = getGlobalState('forms:destroyRefs', () => new WeakMap<object, object[]>());

// An accessor can keep its cleanup in a native private field. Follow the actual
// node injection during construction without asking Angular for another DestroyRef.
export const observeDestroyRefs = (
  create: () => object,
  [view, node]: Parameters<typeof getPendingFactories>,
  owns: () => boolean,
) => {
  const token = core.DestroyRef;
  const key = '__NG_ELEMENT_ID__';
  const descriptor = token && Object.getOwnPropertyDescriptor(token, key);
  // Older Angular versions have no node-level DestroyRef factory.
  /* istanbul ignore if: Angular 5 through 15 compatibility suites */
  if (!token || !descriptor || !descriptor.writable || typeof descriptor.value !== 'function') {
    return create();
  }
  const refs: object[] = [];
  const capture = function (this: unknown, ...args: unknown[]) {
    const ref = descriptor.value.apply(this, args);
    if (Reflect.get(token, key) === capture && owns()) {
      // Self selects the current node even inside an embedded view.
      const injector = core.ɵɵdirectiveInject!(Injector, 2) as unknown as { _lView: object; _tNode: object };
      if (injector._lView === view && injector._tNode === node) {
        refs.push(ref);
      }
    }
    return ref;
  };
  Reflect.set(token, key, capture);
  try {
    const owner = create();
    if (refs.length > 0 && isReference(owner) && 'registerOnChange' in owner && 'writeValue' in owner) {
      destroyRefs.set(owner, refs);
    }
    return owner;
  } finally {
    /* istanbul ignore else: preserve an external replacement during creation */
    if (Reflect.get(token, key) === capture) {
      Reflect.set(token, key, descriptor.value);
    }
  }
};

// A subscription can group several renderer disposers. Observe its public
// registration method without inspecting RxJS's version-specific storage.
export const observeCleanup = (owner: object, field: object, pending: PendingSetup) => {
  const destroy = core.DestroyRef && field instanceof core.DestroyRef;
  const group = destroy || isOpenSubscription(field);
  // A read-only notifier from Subject.asObservable() has no unsubscribe method.
  if (!group && typeof helperExtractPropertyDescriptor(field, 'subscribe')?.value !== 'function') {
    return;
  }
  const subscriptions = (pending.subscriptions ??= observeSubscriptions(pending.removers));
  if (!group) {
    return;
  }
  pending.claims.get(owner)!.grouped ??= new Set();
  const owners = subscriptions.groups.get(field) ?? [];
  if (owners.indexOf(owner) === -1) {
    owners.push(owner);
  }
  if (subscriptions.groups.has(field)) {
    return;
  }
  subscriptions.groups.set(field, owners);
  const key = destroy ? 'onDestroy' : 'add';
  const register = helperExtractPropertyDescriptor(field, key)?.value;
  if (typeof register === 'function') {
    replaceMethod(field, key, function (this: object, ...args: object[]) {
      const result = register.apply(this, args);
      // takeUntilDestroyed installs a notifier before subscribing to the source.
      if (destroy && subscriptions.active) {
        subscriptions.active.notifiers.push(field);
      }
      const assign = pending.removers.get(args[0]);
      if (assign) {
        assign(owners);
      } else if (!subscriptions.active && typeof args[0] === 'function') {
        // The group can receive one cleanup closure for several listeners on the control.
        for (const candidate of owners) {
          claimGroup(pending.claims.get(candidate)!.grouped!);
        }
      }
      return result;
    });
  }
};

export const observeInjectedCleanup = (owner: object, pending: PendingSetup) => {
  const refs = destroyRefs.get(owner);
  if (refs) {
    destroyRefs.delete(owner);
    for (const ref of refs) {
      observeCleanup(owner, ref, pending);
    }
  }
};
