import coreInjector from '../../common/core.injector';
import { AnyType, Type } from '../../common/core.types';
import { getSourceOfMock, readMockOf } from '../../common/func.get-source-of-mock';
import { isNgDef } from '../../common/func.is-ng-def';
import { getTemplateMiddleware } from '../../common/ng-mocks-template-overrides';
import { MockedDebugNode } from '../../mock-render/types';
import {
  getDirectiveTokens,
  getIvyBindings,
  getIvyBindingTargets,
  getIvyDirectives,
} from '../func.parse-provider-tokens-directives';

// A private directive can share the source token of a public signal host.
// Keep Angular's slot indices so an exact match still wins when both are exposed.
const getInputTokens = (point: MockedDebugNode, input: string) => {
  const entries = getIvyBindings(point, 'inputs', input)!;
  const tokens: unknown[] = [];
  for (const { index } of getIvyBindingTargets(entries, input)) {
    tokens[index - entries.start] = entries.declaration(index);
  }
  return tokens;
};

const getDeclarationIndex = (declaration: AnyType<unknown>) => {
  const source = getSourceOfMock(declaration);
  const middleware = getTemplateMiddleware(declaration);
  return (node: MockedDebugNode, input?: string) => {
    const tokens = input === undefined ? getDirectiveTokens(node) : getInputTokens(node, input);
    // A private host mock and its real declaration can share a node.
    const generated = middleware ? tokens.indexOf(middleware) : -1;
    if (generated !== -1) {
      return generated;
    }
    const direct = tokens.indexOf(declaration);
    if (direct !== -1) {
      return direct;
    }
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index];
      if (token === source || readMockOf(token) === source) {
        return index;
      }
    }

    return -1;
  };
};

// The injector can resolve a provider for the token before the declaration that received the bindings.
export const getPointDirective = (point: MockedDebugNode, template: AnyType<unknown>, input?: string) => {
  const directives = getIvyDirectives(point);
  const index = getDeclarationIndex(template)(point, input);

  return directives && index !== -1 ? directives.instance(directives.node.directiveStart + index) : undefined;
};

// A component or directive can also be a provider on an unrelated node.
export const matchDeclaration = (source: Type<unknown>) => {
  if (!isNgDef(source, 'c') && !isNgDef(source, 'd')) {
    return undefined;
  }
  const indexOf = getDeclarationIndex(source);
  return (node: MockedDebugNode) => indexOf(node) !== -1;
};

export default (declaration: AnyType<any>): ((node: MockedDebugNode) => boolean) => {
  const source = getSourceOfMock(declaration);

  return (
    matchDeclaration(source) ??
    (node => !!node && node.providerTokens.indexOf(source) !== -1 && coreInjector(source, node.injector) !== undefined)
  );
};
