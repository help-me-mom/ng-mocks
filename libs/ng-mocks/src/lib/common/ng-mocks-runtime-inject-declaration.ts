import { Injector } from '@angular/core';
import * as angularCore from '@angular/core';

import coreDefineProperty from './core.define-property';

// Angular's node injector delegates a request to the environment injector in its current view.
// Capture that request before a child environment injector can construct a provider of its own.
export default (factory: () => any, resolve: (token: unknown, get: () => any) => any): any => {
  const view = (angularCore as any).ɵɵgetCurrentView();
  const node = (angularCore as any).ɵɵdirectiveInject(Injector)._tNode;
  const pending: Array<{ resolving: boolean }> = [];
  // Only another factory on the owner's own node can start a different request at the same location.
  // The low 20 bits give the start of this node's providers. directiveEnd includes its directives.
  for (let index = node.providerIndexes & 1_048_575; index < node.directiveEnd; index += 1) {
    const entry = view[index];
    if (entry === view[1].blueprint[index] && entry.resolving === false) {
      pending.push(entry);
    }
  }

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
        if (resolving || (angularCore as any).ɵɵgetCurrentView() !== view) {
          return forward();
        }
        resolving = true;
        try {
          const current = (angularCore as any).ɵɵdirectiveInject(Injector)._tNode;
          return current !== node || pending.some(entry => entry.resolving) ? forward() : resolve(token, forward);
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
  // Angular 16 changed the LView header and its embedded-injector flag.
  const layout =
    Number(angularCore.VERSION.major) < 16
      ? /* istanbul ignore next: Angular 14 and 15 compatibility suites */ { declaration: 15, embedded: 21, flag: 1024 }
      : { declaration: 14, embedded: 20, flag: 2048 };
  wrap(view, 9);
  for (let cursor = view; cursor[2] & layout.flag; cursor = cursor[layout.declaration]) {
    if (cursor[layout.embedded]) {
      wrap(cursor, layout.embedded);
    }
  }
  try {
    return factory();
  } finally {
    for (const restore of restorers) {
      restore();
    }
  }
};
