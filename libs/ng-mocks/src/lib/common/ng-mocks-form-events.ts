import { DebugNode, ElementRef, getDebugNode } from '@angular/core';
import { EventManager } from '@angular/platform-browser';

import { ownKeys, readField } from './core.helpers';
import { claimGroup, observeCleanup, observeInjectedCleanup, PendingSetup } from './ng-mocks-form-cleanup';
import { listenerField, listenerFields, nativeOwner, rememberCallback } from './ng-mocks-form-fields';
import { claimNativeListeners, Observation, observeAsyncNative, observeNative } from './ng-mocks-form-native';
import { AsyncRemovers, observeSubscriptions } from './ng-mocks-form-subscriptions';
import { getGlobalState } from './ng-mocks-universe';

export { observeDestroyRefs } from './ng-mocks-form-cleanup';

export const formEvents = {
  registerOnChange: ['input', 'change'],
  registerOnTouched: ['focus', 'blur', 'focusout'],
};

const propertyEvents = [...formEvents.registerOnChange, ...formEvents.registerOnTouched];
const propertyOwners = getGlobalState(
  'forms:propertyOwners',
  () => new WeakMap<HTMLElement, Map<string, { handler: unknown; owners: unknown[] }>>(),
);

// Read the browser's event slots without invoking a custom element's getters.
const eventProperty = (host: HTMLElement, name: string): unknown =>
  Reflect.get(HTMLElement.prototype, `on${name}`, host);

export const observeEventProperties = <T>(host: HTMLElement, create: () => T, instance?: object) => {
  const before = [];
  for (const name of propertyEvents) {
    before.push(eventProperty(host, name));
  }
  const result = create();
  const owner = instance ?? result;
  for (let index = 0; index < propertyEvents.length; index += 1) {
    const name = propertyEvents[index];
    const handler = eventProperty(host, name);
    if (handler && handler !== before[index]) {
      const entries = propertyOwners.get(host) ?? new Map();
      // An injected directive can finish its own construction first.
      if (entries.get(name)?.handler !== handler) {
        // View Engine constructs all members of a multi provider in one factory.
        entries.set(name, { handler, owners: Array.isArray(owner) ? owner : [owner] });
        propertyOwners.set(host, entries);
      }
    }
  }
  return result;
};

// Leave late replacements and handlers of unknown origin on the DOM path.
export const hasEventProperty = (host: HTMLElement, name: string, accessor: object) => {
  const handler: unknown = Reflect.get(host, `on${name}`);
  const entry = propertyOwners.get(host)?.get(name);
  return (
    typeof handler === 'function' && (!entry || entry.handler !== handler || entry.owners.indexOf(accessor) !== -1)
  );
};

export interface Listener {
  element: HTMLElement;
  name: string;
}

export type Removers = Map<unknown, (owners: object[], registry?: typeof listeners) => void>;

export const listeners = getGlobalState('forms:listeners', () => new WeakMap<object, Set<Listener>>());
export const setupListeners = getGlobalState('forms:setupListeners', () => new WeakMap<object, Set<Listener>>());
const rendererEvents = getGlobalState('forms:rendererEvents', () => new WeakMap<object, true>());
// An accessor can install a listener on any model write or after the control is enabled.
export const writes = getGlobalState('forms:writes', () => new Set<() => void>());

// View Engine appends the debug entry before it calls EventManager. It leaves
// the same entry in the list after disposal. Use the live registration instead.
export const rememberRendererEvent = (node: DebugNode | null, name: string): void => {
  const events = Object.getOwnPropertyDescriptor(node ?? {}, 'listeners')?.value;
  const event = events?.[events.length - 1];
  if (event?.name === name) {
    rendererEvents.set(event, true);
  }
};

export const isRendererEvent = (event: object): boolean => rendererEvents.has(event);

export const hasRendererListener = (
  accessor: object,
  element: HTMLElement,
  events: string[],
  setup = false,
): boolean | undefined => {
  const pending = asyncSetup.pending?.claims.get(accessor);
  pending?.assign();
  pending?.claimTeardown?.();
  claimNativeListeners(element);
  const entries = (setup ? setupListeners : listeners).get(accessor);
  if (entries) {
    for (const entry of entries) {
      if (entry.element === element && events.indexOf(entry.name) !== -1) {
        return true;
      }
    }
  }
  // A deferred or custom setup can hide a locked registration from the observer.
  return setup && !entries ? undefined : false;
};

type ListenerSets = Set<Listener> | Set<Listener>[];
type ListenerFilter = Observation['filter'];

const recordListener = (entries: ListenerSets, entry: Listener, accepted: boolean) => {
  const targets = Array.isArray(entries) ? entries : [entries];
  if (accepted) {
    for (const target of targets) {
      target.add(entry);
    }
  }
  const forget = () => {
    for (const target of targets) {
      target.delete(entry);
    }
  };
  const assign = (owners: object[], registry = listeners) => {
    if (Array.isArray(entries) || !entries.delete(entry)) {
      return;
    }
    targets.length = 0;
    for (const owner of owners) {
      const active = getListeners(owner, registry);
      active.add(entry);
      targets.push(active);
    }
  };
  return { assign, forget, targets, accepted, owner: entries };
};

const acceptsEvent = (name: string, filter?: ListenerFilter) => !Array.isArray(filter) || filter.indexOf(name) !== -1;

const recordFormEvent = (entries: ListenerSets, element: HTMLElement, name: string, filter?: ListenerFilter) => {
  if (typeof filter === 'function' && !filter()) {
    return undefined;
  }
  // An accessor can start listening for edits on a key press or on focus.
  // Observe setup handlers without counting them as change or touch callbacks.
  return recordListener(entries, { element, name }, acceptsEvent(name, filter));
};

const nativeObservation = (registration: ReturnType<typeof recordListener>, filter?: ListenerFilter): Observation => {
  const observation: Observation = {
    forget: registration.forget,
    accepted: registration.accepted,
    filter,
    owner: registration.owner,
    listen: (element, name) => {
      const next = recordFormEvent(registration.targets, element, name, observation.filter);
      return next && nativeObservation(next, observation.filter);
    },
  };
  return observation;
};

// A parent can share a notifier or a cleanup group across several controls.
const listenerOwner = (owners: object[], candidates: Set<object> | undefined) => {
  for (const owner of owners) {
    if (candidates?.has(owner)) {
      return owner;
    }
  }
  return undefined;
};

type AddListener = EventManager['addEventListener'];
const registerRenderer = (
  add: AddListener,
  manager: EventManager,
  args: Parameters<AddListener>,
  registration: ReturnType<typeof recordListener>,
  filter?: ListenerFilter,
  tracking?: Removers | PendingSetup,
) => {
  const { forget, assign, targets } = registration;
  let activeFilter = filter;
  const once = args[3]?.once;
  const handle = args[2];
  writes.add(forget);
  args[2] = function (this: unknown, ...params: unknown[]) {
    // A saved element can still dispatch a pending event after TestBed resets.
    if (!writes.has(forget)) {
      return handle.apply(this, params);
    }
    // The browser removes one-time listeners before invoking their callback.
    if (once) {
      writes.delete(forget);
      forget();
    }
    // An unclaimed handler can install its own listener before a query.
    // Let the new cleanup handle identify its owner independently.
    if (tracking && 'claims' in tracking && targets[0] === registration.owner) {
      return handle.apply(this, params);
    }
    // Persistent handlers can also dispose themselves and install replacements.
    // Keep new registrations on the same owners with the same event filter.
    return observeListeners(targets, () => handle.apply(this, params), activeFilter);
  };
  const remove = add.apply(manager, args);
  const dispose = () => {
    remove();
    writes.delete(forget);
    forget();
  };
  // Synchronous setup can return a known renderer disposer alongside a pending async listener.
  rendererEvents.set(dispose, true);
  if (tracking && 'claims' in tracking) {
    // Only a stored disposer tells us which async registration installed this handler.
    tracking.removers.set(dispose, owners => {
      const owner = listenerOwner(owners, tracking.elements.get(args[0])) ?? owners[0];
      activeFilter = tracking.claims.get(owner)!.events;
      assign([owner]);
      if (!acceptsEvent(args[1], activeFilter)) {
        forget();
      }
    });
  } else {
    tracking?.set(dispose, assign);
  }
  return dispose;
};

interface AsyncSetup {
  depth: number;
  install?: () => void;
  pending?: PendingSetup;
}
const asyncSetup = getGlobalState('forms:asyncSetup', (): AsyncSetup => ({ depth: 0 }));

// An accessor can wrap Angular's callbacks when it connects or reconnects.
// Ignore functions stored during registration. A cleanup closure stored
// before or after registration can still identify the pending listeners.
export const captureFormCallbacks = (owner: object, register: unknown) => {
  const known = asyncSetup.pending?.claims.get(owner)?.known;
  if (!known) {
    return undefined;
  }
  // NgForm can finish setup and restore an arrow field before the cleanup check.
  known.add(register);
  const before = new Set(listenerFields(owner));
  return () => {
    for (const field of listenerFields(owner)) {
      if (typeof field === 'function' && !before.has(field)) {
        known.add(field);
      }
    }
  };
};

const startAsyncSetup = () => {
  const pending: PendingSetup = { claims: new WeakMap(), elements: new WeakMap(), removers: new WeakMap() };
  // An inner hook can return a promise while the outer observer still owns
  // EventManager. Wait for its synchronous cleanup before installing ours.
  if (asyncSetup.depth) {
    asyncSetup.install = () => installAsyncListeners(pending);
  } else {
    installAsyncListeners(pending);
  }
  return pending;
};

export const observeAsyncSetup = (
  owner: object,
  assign: (owner: object, removers: AsyncRemovers) => void,
  host: HTMLElement | undefined,
  registration?: { events?: string[] },
) => {
  const pending = (asyncSetup.pending ??= startAsyncSetup());
  const { claims, removers } = pending;
  const previous = claims.get(owner);
  if (!previous || !('events' in previous)) {
    claims.set(owner, { assign: () => assign(owner, removers), grouped: previous?.grouped, ...registration });
  } else if (registration && previous.events !== registration.events) {
    // Both operations can be pending on the same accessor. Preserve DOM dispatch in that case.
    previous.events = undefined;
  }
  if (host) {
    registerElement(owner, host, pending, !!registration);
  }
  if ('ngOnDestroy' in owner) {
    claims.get(owner)!.grouped ??= new Set();
  }
  observeInjectedCleanup(owner, pending);
  observeFields(owner, pending, !!registration);
};

// Inputs can supply the first cleanup stream after form registration.
export const refreshAsyncSetup = (owner: object) => {
  const pending = asyncSetup.pending;
  if (pending?.claims.has(owner)) {
    observeFields(owner, pending, false);
  }
};

const registerElement = (owner: object, element: HTMLElement, pending: PendingSetup, registration: boolean) => {
  const owners = pending.elements.get(element) ?? new Set();
  owners.add(owner);
  pending.elements.set(element, owners);
  if (registration || 'ngOnDestroy' in owner) {
    // A void hook can schedule subscriptions that the accessor stores for teardown.
    pending.subscriptions ??= observeSubscriptions(pending.removers);
  }
};

const observeFields = (owner: object, pending: PendingSetup, registration: boolean) => {
  for (const key of ownKeys(owner)) {
    const field = listenerField(owner, key);
    const element = field instanceof ElementRef ? readField(field, 'nativeElement') : field;
    if (typeof HTMLElement !== 'undefined' && element instanceof HTMLElement) {
      registerElement(owner, element, pending, registration);
    } else if (field && typeof field === 'object') {
      observeCleanup(owner, field, pending);
    }
  }
};

// A closure can hide the actual disposers. Only collect listeners on this host
// during the same turn as a registration with the accessor's cleanup group.
const cleanupGroup = (pending: PendingSetup, candidates: Set<object>) => {
  for (const candidate of candidates) {
    const { grouped } = pending.claims.get(candidate)!;
    if (grouped) {
      return { grouped, candidate };
    }
  }
  return undefined;
};

// An async hook can store one teardown for several listeners instead of keeping
// each remover. Limit the group to registrations on this host in the same turn.
const observeTeardown = (pending: PendingSetup, owner: object, group: Set<() => void>) => {
  const setup = pending.claims.get(owner)!;
  if ('ngOnDestroy' in owner) {
    // A native callback identifies one listener, whether saved before or after addEventListener.
    const known = new Set(listenerFields(owner));
    setup.known = known;
    // A caller can use the listener as soon as the hook stores the closure.
    setup.claimTeardown = () => {
      for (const field of listenerFields(owner)) {
        if (typeof field === 'function' && !known.has(field) && !isRendererEvent(field)) {
          claimGroup(group);
          break;
        }
      }
    };
  }
  Promise.resolve().then(() => {
    if (group.size > 0) {
      setup.claimTeardown?.();
    }
    setup.claimTeardown = undefined;
    setup.known = undefined;
    group.clear();
  });
};

const installAsyncListeners = (pending: PendingSetup) => {
  if (typeof HTMLElement !== 'undefined') {
    observeAsyncNative((target, callback, options) => {
      const signal = options && typeof options === 'object' && readField(options, 'signal');
      const owner = pending.claims.has(callback) ? callback : nativeOwner(pending, target, [callback], signal);
      if (owner) {
        const { events, known } = pending.claims.get(owner)!;
        rememberCallback(known, callback);
        return (element, name) =>
          nativeObservation(recordListener(getListeners(owner), { element, name }, acceptsEvent(name, events)), events);
      }
      const assignments = pending.subscriptions?.active?.assignments;
      const candidates = pending.elements.get(target);
      const group = candidates && cleanupGroup(pending, candidates);
      if (!candidates) {
        return undefined;
      }
      return (element, name) => {
        if (!assignments && !group && propertyEvents.indexOf(name) === -1) {
          return undefined;
        }
        const entry = recordListener(new Set(), { element, name }, true);
        const observation = nativeObservation(entry);
        const assign = (accessor?: object) => {
          if (!accessor) {
            return;
          }
          observation.claim = undefined;
          observation.filter = pending.claims.get(accessor)!.events;
          if (acceptsEvent(name, observation.filter)) {
            entry.assign([accessor]);
          }
        };
        // An accessor can save the callback for teardown after addEventListener returns.
        observation.claim = () => assign(nativeOwner(pending, target, [callback], signal));
        // A subscription can be stored directly or closed inside a grouped teardown.
        assignments?.push((owners, notifiers) =>
          assign(notifiers ? nativeOwner(pending, target, notifiers) : listenerOwner(owners, candidates)),
        );
        if (group) {
          const { grouped, candidate } = group;
          // A parent can register another listener before the cleanup microtask.
          // Complete the previous group if the accessor has already stored its teardown.
          const setup = pending.claims.get(candidate)!;
          setup.claimTeardown?.();
          if (grouped.size === 0) {
            observeTeardown(pending, candidate, grouped);
          }
          rememberCallback(setup.known, callback);
          grouped.add(() => assign(candidate));
        }
        return observation;
      };
    }, writes);
  }
  const add = EventManager.prototype.addEventListener;
  const observe: AddListener = function (this: EventManager, ...args) {
    const [element, name] = args;
    // The innermost synchronous observer already knows its owner.
    if (EventManager.prototype.addEventListener !== observe || propertyEvents.indexOf(name) === -1) {
      return add.apply(this, args);
    }
    const registration = recordListener(new Set(), { element, name }, true);
    return registerRenderer(add, this, args, registration, undefined, pending);
  };
  EventManager.prototype.addEventListener = observe;
  writes.add(() => {
    asyncSetup.pending = undefined;
    /* istanbul ignore else: keep an external replacement of EventManager */
    if (EventManager.prototype.addEventListener === observe) {
      EventManager.prototype.addEventListener = add;
    }
  });
};

// Renderer2.listen registrations do not appear in Ivy's DebugElement.listeners.
// Only record events while the accessor itself is running.
export const observeListeners = <T>(
  entries: ListenerSets,
  run: () => T,
  filter?: ListenerFilter,
  removers?: Removers,
): T => {
  const add = EventManager.prototype.addEventListener;
  const record = (element: HTMLElement, name: string) => {
    // A dependency resolved during initialization owns its own renderer listeners.
    return EventManager.prototype.addEventListener === observe
      ? recordFormEvent(entries, element, name, filter)
      : undefined;
  };
  // Renderer registrations have their own disposal tracking. Record each event only once.
  let renderer = false;
  const observe: typeof add = function (this: EventManager, ...args) {
    renderer = true;
    try {
      rememberRendererEvent(getDebugNode(args[0]), args[1]);
      const registration = record(args[0], args[1]);
      return registration ? registerRenderer(add, this, args, registration, filter, removers) : add.apply(this, args);
    } finally {
      renderer = false;
    }
  };
  EventManager.prototype.addEventListener = observe;
  asyncSetup.depth += 1;
  try {
    if (typeof HTMLElement !== 'undefined') {
      return observeNative(
        run,
        (element, name) => {
          const registration = renderer ? undefined : record(element, name);
          if (registration) {
            removers?.set(registration.forget, registration.assign);
            return nativeObservation(registration, filter);
          }
          return undefined;
        },
        writes,
      );
    }
    return run();
  } finally {
    EventManager.prototype.addEventListener = add;
    asyncSetup.depth -= 1;
    if (!asyncSetup.depth && asyncSetup.install) {
      asyncSetup.install();
      asyncSetup.install = undefined;
    }
  }
};

export const getListeners = (accessor: object, registry = listeners) => {
  const entries = registry.get(accessor) ?? new Set<Listener>();
  registry.set(accessor, entries);
  return entries;
};
