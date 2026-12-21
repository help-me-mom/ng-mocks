import { EventEmitter } from '@angular/core';

import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';

import { readField } from './core.helpers';
import { replaceMethod } from './ng-mocks-form-overrides';

type AssignListener = (owners: object[]) => void;
export type AsyncRemovers = WeakMap<object, AssignListener>;
interface SubscriptionCapture {
  assignments: ((owners: object[], notifiers?: object[]) => void)[];
  notifiers: object[];
  source?: object;
}

export const isOpenSubscription = (field: object) =>
  readField(field, 'closed') === false &&
  typeof helperExtractPropertyDescriptor(field, 'unsubscribe')?.value === 'function';

// A group created after an await can already contain the listeners when
// the accessor first exposes it. Older RxJS wraps function teardowns.
export const collectTeardowns = (group: object, fields: unknown[]) => {
  const groups = [group];
  const seen = new Set(groups);
  for (let cursor = 0; cursor < groups.length; cursor += 1) {
    const current = groups[cursor];
    fields.push(readField(current, 'initialTeardown') ?? readField(current, '_unsubscribe'));
    const entries = readField(current, '_finalizers') ?? readField(current, '_subscriptions');
    if (!Array.isArray(entries)) {
      continue;
    }
    for (let index = 0; index < entries.length; index += 1) {
      const entry = readField(entries, index);
      fields.push(entry);
      if (entry && typeof entry === 'object' && isOpenSubscription(entry) && !seen.has(entry)) {
        seen.add(entry);
        groups.push(entry);
      }
    }
  }
};

// takeUntil subscribes to the notifier first and passes the same subscriber
// to the source. Older operators store the notifier on the operator itself.
// Combining streams does not make one the cleanup signal for the other.
const connectNotifier = (capture: SubscriptionCapture, observable: object, result: object) => {
  if (
    capture.source &&
    (capture.source === result || helperExtractPropertyDescriptor(readField(observable, 'operator'), 'notifier'))
  ) {
    for (const assign of capture.assignments) {
      assign([], capture.notifiers);
    }
  }
};

const collectSource = (
  parent: SubscriptionCapture,
  capture: SubscriptionCapture,
  observable: object,
  result: object,
) => {
  if (parent.assignments.length === 0) {
    if (capture.assignments.length === 0) {
      // A filter or asObservable can hide the field held by the accessor.
      parent.notifiers.push(observable, ...capture.notifiers);
    } else if (parent.notifiers.length > 0) {
      parent.source = result;
    }
  }
  parent.assignments.push(...capture.assignments);
};

// fromEvent hides the DOM callback in a closure. Associate native registrations
// with the subscription returned to the caller, including through operators.
export const observeSubscriptions = (removers: AsyncRemovers) => {
  // Use Angular's copy of RxJS without bundling a second Observable.
  const observable = new EventEmitter().asObservable();
  const subscribe = observable.subscribe;
  const state: { active?: SubscriptionCapture; groups: WeakMap<object, object[]> } = { groups: new WeakMap() };
  replaceMethod(
    Object.getPrototypeOf(observable),
    'subscribe',
    function (this: typeof observable, ...args: Parameters<typeof subscribe>) {
      const parent = state.active;
      const capture: SubscriptionCapture = { assignments: [], notifiers: [] };
      state.active = capture;
      try {
        const result = subscribe.apply(this, args);
        connectNotifier(capture, this, result);
        // An independent subscription made from an observer has its own subscriber.
        const subscriber: unknown = args[0];
        if (parent && subscriber === result) {
          collectSource(parent, capture, this, result);
        } else if (capture.assignments.length > 0) {
          removers.set(result, owners => {
            for (const assign of capture.assignments) {
              assign(owners);
            }
          });
        }
        return result;
      } finally {
        state.active = parent;
      }
    },
  );
  return state;
};
