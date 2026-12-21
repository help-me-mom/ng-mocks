import { Injector } from '@angular/core';
import * as angularCore from '@angular/core';

import coreDefineProperty from './core.define-property';

interface NodeFactory {
  resolving: boolean;
  factory: (...args: unknown[]) => object;
  multi?: Array<() => object>;
}

type View = Record<number, NodeFactory> & {
  1: { blueprint: NodeFactory[]; data: unknown[] };
};
interface Node {
  providerIndexes: number;
  directiveStart: number;
  directiveEnd: number;
}

// Angular initializes the pre-order hook flags before it calls any factory.
export const getViewLayout = (view: Record<number, unknown>) =>
  typeof view[18] === 'number'
    ? /* istanbul ignore next: Angular 14 and 15 compatibility suites */ { parent: view[15], embedded: 21 }
    : { parent: view[14], embedded: 20 };

// Early Ivy stores the first provider in 16 bits. Later layouts use 20.
export const getProviderStart = (node: Node) => {
  const start = node.providerIndexes & 1_048_575;
  return start > node.directiveEnd ? start & 65_535 : start;
};

// Angular passes the view and node as the last two arguments to an Ivy factory.
export const getPendingFactories = (view: View, node: Node & { index: number }, end = node.directiveEnd) => {
  const pending: NodeFactory[] = [];
  // Only another factory on the owner's own node can start a different request at the same location.
  for (let index = getProviderStart(node); index < end; index += 1) {
    const entry = view[index];
    if (entry === view[1].blueprint[index] && entry.resolving === false) {
      pending.push(entry);
    }
  }

  return pending;
};

// Angular's node injector delegates a request to the environment injector in its current view.
// Capture that request before a child environment injector can construct a provider of its own.
export default (
  factory: () => any,
  resolve: (token: unknown, get: () => any, fallback: unknown) => any,
  captured?: Parameters<typeof getPendingFactories>,
): any => {
  // Angular 17 and 18 can request the effect scheduler in a later hook or write.
  // Reuse the factory location there because directive injection needs a factory.
  const active = (angularCore as any).ɵɵgetCurrentView();
  const [view, node] = captured || [active, (angularCore as any).ɵɵdirectiveInject(Injector)._tNode];
  const pending = getPendingFactories(view, node);
  const restorers: Array<() => void> = [];
  let resolving = false;
  const wrap = (location: any[], slot: number) => {
    const injector = location[slot];
    const get = (token: unknown, ...args: unknown[]) => injector.get(token, ...args);
    const proxy = Object.create(injector);
    coreDefineProperty(
      proxy,
      'get',
      (token: unknown, ...args: unknown[]) => {
        const forward = () => get(token, ...args);
        if (resolving || (angularCore as any).ɵɵgetCurrentView() !== active) {
          return forward();
        }
        resolving = true;
        try {
          const otherNode = !captured && (angularCore as any).ɵɵdirectiveInject(Injector)._tNode !== node;
          return otherNode || pending.some(entry => entry.resolving) ? forward() : resolve(token, forward, args[0]);
        } finally {
          resolving = false;
        }
      },
      true,
    );
    location[slot] = proxy;
    restorers.push(() => {
      location[slot] = injector;
      // Views created during construction can retain the forwarding injector after this factory returns.
      proxy.get = get;
    });
  };

  // Angular consults a supplied embedded-view injector before the environment injector.
  wrap(view, 9);
  let cursor = view;
  while (cursor) {
    const { embedded, parent } = getViewLayout(cursor);
    if (cursor[embedded]) {
      wrap(cursor, embedded);
    }
    cursor = parent;
  }
  try {
    return factory();
  } finally {
    for (const restore of restorers) {
      restore();
    }
  }
};
