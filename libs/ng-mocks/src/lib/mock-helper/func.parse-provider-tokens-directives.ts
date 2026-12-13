import { Directive } from '@angular/core';

import { getSourceOfMock } from '../common/func.get-source-of-mock';
import funcGetType from '../common/func.get-type';
import { MockedDebugNode } from '../mock-render/types';
import collectDeclarations from '../resolve/collect-declarations';
import resolveHostDirectives from '../resolve/resolve-host-directives';

import funcGetPublicProviderKeys from './crawl/func.get-public-provider-keys';

// A directive class can also be a DI token without being attached to the element.
export const getDirectiveTokens = (node: MockedDebugNode | null | undefined): unknown[] => {
  if (!node) {
    return [];
  }
  const { _tNode, elDef } = node.injector as {
    _tNode?: { directiveStart: number; directiveEnd: number };
    elDef?: { element: { publicProviders: Record<string, { flags: number; provider: { token: unknown } }> } };
  };
  if (elDef) {
    // View Engine uses the TypeDirective flag for components and directives.
    const providers = elDef.element.publicProviders;
    return funcGetPublicProviderKeys(node)
      .filter(key => providers[key].flags & 16_384)
      .map(key => providers[key].provider.token);
  }

  // Ivy lists providers first, followed by the directives on this node.
  const tokens = node.providerTokens;
  return _tNode ? tokens.slice(tokens.length - (_tNode.directiveEnd - _tNode.directiveStart)) : tokens;
};

export default (token: unknown): Directive | undefined => {
  try {
    // Reading metadata must not instantiate unrelated providers on the same node.
    const provider = funcGetType(token);

    if (typeof provider !== 'function') {
      return undefined;
    }
    const source = getSourceOfMock(provider);
    const declaration = collectDeclarations(source);
    const meta = declaration.Component || declaration.Directive;
    // TestBed applies host overrides to the actual declaration, including generated mocks.
    const hostDirectives = resolveHostDirectives(provider);

    return meta && hostDirectives ? { ...meta, hostDirectives } : meta;
  } catch {
    return undefined;
  }
};
