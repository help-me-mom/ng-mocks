import { Directive, Injector, Type } from '@angular/core';

import funcGetType from '../common/func.get-type';
import { MockedDebugNode } from '../mock-render/types';
import collectDeclarations, { resolveDirectiveMetadata } from '../resolve/collect-declarations';

import funcGetPublicProviderKeys from './crawl/func.get-public-provider-keys';

type BindingTable = Record<string, Array<number | string> | undefined>;

interface BindingNode {
  parent?: BindingNode | null;
  index: number;
  injectorIndex: number;
  tViews?: unknown;
  directiveStart: number;
  directiveEnd: number;
  customControlIndex?: number;
  directiveToIndex?: Map<unknown, number | [number, number, number]>;
  inputs?: BindingTable;
  outputs?: BindingTable;
  hostDirectiveInputs?: BindingTable;
  hostDirectiveOutputs?: BindingTable;
}

export interface NodeInjector extends Injector {
  _tNode?: BindingNode;
  _lView?: Record<number, Record<string, unknown>> & {
    1: {
      type: number;
      declTNode?: BindingNode;
      firstChild: { index: number };
      blueprint: Array<{ canSeeViewProviders: boolean; multi?: unknown[] }>;
      data: Array<{ type: Type<unknown> }>;
    };
  };
}

// Only own entries in Angular's binding tables represent public names on this element.
const readBindings = (table: BindingTable | undefined, name: string) =>
  table && Object.prototype.hasOwnProperty.call(table, name) ? (table[name] ?? []) : [];

export const getIvyDirectives = (el: MockedDebugNode | null | undefined) => {
  const injector: NodeInjector | undefined = el?.injector;
  if (!injector?._tNode) {
    return undefined;
  }
  const { _tNode: node, _lView: view } = injector;
  return {
    node,
    view,
    // The directive definition and its instance occupy matching slots. User fields can shadow constructor.
    declaration: (index: number) => view?.[1]?.data?.[index]?.type,
    instance: (index: number) => view?.[index],
    // Ivy lists private providers, public providers and then directives. The blueprint
    // retains the factory's visibility after injection. The layout of providerIndexes varies.
    viewProviderCount: (tokenCount: number) => {
      const start = node.directiveEnd - tokenCount;
      let count = 0;
      while (view && start + count < node.directiveStart && view[1].blueprint[start + count].canSeeViewProviders) {
        count += 1;
      }
      return count;
    },
  };
};

export const getIvyBindings = (el: MockedDebugNode | null | undefined, attr: 'inputs' | 'outputs', name: string) => {
  const directives = getIvyDirectives(el);
  if (!directives) {
    return undefined;
  }
  const { node, instance, declaration } = directives;
  return {
    start: node.directiveStart,
    control: node.customControlIndex,
    instance,
    declaration,
    direct: readBindings(node[attr], name),
    host: readBindings(attr === 'inputs' ? node.hostDirectiveInputs : node.hostDirectiveOutputs, name),
  };
};

export const getIvyBindingTargets = (entries: NonNullable<ReturnType<typeof getIvyBindings>>, name: string) => {
  const targets = [];
  const slots = [...entries.direct, ...entries.host];
  for (let position = 0; position < slots.length; position += 1) {
    const index = slots[position];
    // Input flags are numeric too, but fall below the node's directive indices.
    if (typeof index !== 'number' || index < entries.start) {
      continue;
    }

    // Older node tuples store private names. Separate host tuples store public aliases.
    const mapped = slots[position + 1];
    targets.push({
      index,
      name: typeof mapped === 'string' ? mapped : name,
      privateName: position < entries.direct.length && typeof mapped === 'string',
    });
  }
  return targets;
};

// Ivy appends the local directives after the node's ordinary providers.
export const getDirectiveStart = (node: BindingNode, count: number) =>
  count - (node.directiveEnd - node.directiveStart);

// A directive class can also be a DI token without being attached to the element.
export const getDirectiveTokens = (node: MockedDebugNode | null | undefined): unknown[] => {
  if (!node) {
    return [];
  }
  const { _tNode, elDef } = node.injector as {
    _tNode?: BindingNode;
    elDef?: { element: { publicProviders: Record<string, { flags: number; provider: { token: unknown } }> } };
  };
  if (elDef) {
    // View Engine uses the TypeDirective flag for components and directives.
    const providers = elDef.element.publicProviders;
    return funcGetPublicProviderKeys(node)
      .filter(key => providers[key].flags & 16_384)
      .map(key => providers[key].provider.token);
  }

  const tokens = node.providerTokens;
  return _tNode ? tokens.slice(getDirectiveStart(_tNode, tokens.length)) : tokens;
};

export default (token: unknown): Directive | undefined => {
  try {
    // Reading metadata must not instantiate unrelated providers on the same node.
    const provider = funcGetType(token);

    if (typeof provider !== 'function') {
      return undefined;
    }
    return resolveDirectiveMetadata(collectDeclarations(provider), provider);
  } catch {
    return undefined;
  }
};
