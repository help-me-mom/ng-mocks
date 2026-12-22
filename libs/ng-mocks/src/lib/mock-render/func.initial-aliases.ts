import * as angularCore from '@angular/core';

import coreDefineProperty from '../common/core.define-property';
import { DirectiveIo } from '../common/core.types';
import funcDirectiveIoParse from '../common/func.directive-io-parse';

import captureInitialBinding, { rememberInitialBinding } from './func.capture-initial-binding';

export type InitialAliases = Map<string, string[][]>;

// Group each directive separately. Two hosts can use the same field name.
export const addInitialAliases = (aliases: InitialAliases, inputs: DirectiveIo[]): void => {
  const fields = new Map<string, string[]>();
  for (const input of inputs) {
    const { name, alias } = funcDirectiveIoParse(input);
    const key = alias || name;
    const names = fields.get(name) ?? [];
    names.push(key);
    fields.set(name, names);
  }
  for (const names of fields.values()) {
    if (names.length < 2) {
      continue;
    }
    for (const name of names) {
      // One public binding can also write to another directive on the same element.
      const groups = aliases.get(name) ?? [];
      groups.push(names);
      aliases.set(name, groups);
    }
  }
};

interface AliasWrapper {
  [name: string]: unknown;
  __ngMocksAlias(name: string, early: boolean): unknown;
}

// Ivy runs [style] and [class] before ordinary bindings regardless of attribute order.
// Reserve one slot per alias on the generated wrapper and initialize shared inputs first.
export const prependInitialAliases = (wrapper: object, aliases: InitialAliases, directInputs: string[] = []): void => {
  const { ɵcmp } = wrapper as { ɵcmp: { vars: number; template(flags: number, context: AliasWrapper): void } };
  const template = ɵcmp.template;
  ɵcmp.vars += aliases.size + directInputs.length;
  ɵcmp.template = (flags, context) => {
    if (flags & 2) {
      for (const name of aliases.keys()) {
        angularCore.ɵɵproperty(name, context.__ngMocksAlias(name, true));
      }
      // Apply a public input after selector matching. Angular still updates
      // host directives, transforms and change hooks through the same instruction.
      for (const name of directInputs) {
        angularCore.ɵɵproperty(name, aliases.has(name) ? context.__ngMocksAlias(name, false) : context[name]);
      }
    }
    template(flags, context);
  };
};

type InputTable = Record<string, Array<number | string>>;
interface BindingNode {
  directiveStart: number;
  inputs?: InputTable;
  hostDirectiveInputs?: InputTable;
}

// A binding can select an additional directive outside the declared host directives.
// Older Ivy tables also contain field names and flags between directive indices.
const countRecipients = (view: unknown, name: string): number => {
  const node = (view as { 1: { firstChild: BindingNode } })[1].firstChild;
  let count = 0;
  for (const table of [node.inputs, node.hostDirectiveInputs]) {
    if (!table || !Object.prototype.hasOwnProperty.call(table, name)) {
      continue;
    }
    for (const index of table[name]) {
      if (typeof index === 'number' && index >= node.directiveStart) {
        count += 1;
      }
    }
  }
  return count;
};

export const installInitialAliases = (wrapper: object, internal: Set<string | symbol>, aliases: InitialAliases) => {
  if (aliases.size === 0) {
    return undefined;
  }
  const pending = new Map<string, Array<() => void>>();
  for (const name of aliases.keys()) {
    pending.set(name, []);
  }
  const initial = new Map<string, unknown>();
  const defaults = new Map<string, () => boolean>();
  const supplied = (name: string) => !defaults.get(name)?.();
  const countWrites = (groups: string[][]) => {
    let count = 0;
    for (const names of groups) {
      for (const name of names) {
        if (supplied(name)) {
          count += 1;
          break;
        }
      }
    }
    return count;
  };

  // Only a template read can identify the binding slot. Reading the wrapper
  // before detectChanges must leave the first write pending.
  internal.add('__ngMocksAlias');
  coreDefineProperty(wrapper, '__ngMocksAlias', (name: string, early = false) => {
    const signals = pending.get(name);
    const params = wrapper as Record<string, unknown>;
    if (!signals) {
      return early ? initial.get(name) : params[name];
    }

    const explicit = supplied(name);
    const covered = countWrites(aliases.get(name)!);
    const view = angularCore.ɵɵgetCurrentView();
    const needsDefault = !explicit && covered < countRecipients(view, name);
    if (early && (!needsDefault || !covered)) {
      captureInitialBinding(view, undefined, 'skip');
      return undefined;
    }

    // The extra binding stays constant. Only the ordinary binding receives updates.
    const value = params[name];
    if (early) {
      initial.set(name, value);
    } else {
      pending.delete(name);
      if (!explicit) {
        const action = needsDefault && !initial.has(name) ? 'write' : 'skip';
        rememberInitialBinding(wrapper, name, captureInitialBinding(view, value, action));
        if (action === 'skip') {
          return value;
        }
      }
    }
    if (needsDefault) {
      for (const prepare of signals) {
        prepare();
      }
    }
    return value;
  });

  return { defaults, pending };
};
