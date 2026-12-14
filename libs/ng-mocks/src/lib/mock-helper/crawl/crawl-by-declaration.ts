import coreInjector from '../../common/core.injector';
import { AnyType, Type } from '../../common/core.types';
import { getSourceOfMock, readMockOf } from '../../common/func.get-source-of-mock';
import { isNgDef } from '../../common/func.is-ng-def';
import { getTemplateMiddleware } from '../../common/ng-mocks-template-overrides';
import { MockedDebugNode } from '../../mock-render/types';
import { getDirectiveTokens, getIvyDirectives } from '../func.parse-provider-tokens-directives';

const getDeclarationIndex = (declaration: AnyType<unknown>) => {
  const source = getSourceOfMock(declaration);
  const middleware = getTemplateMiddleware(source);
  return (node: MockedDebugNode) => {
    const tokens = getDirectiveTokens(node);
    // A private host mock and its real declaration can share a node.
    const direct = tokens.indexOf(declaration);
    if (direct !== -1) {
      return direct;
    }
    for (let index = 0; index < tokens.length; index += 1) {
      const token = tokens[index];
      if (token === source || token === middleware || readMockOf(token) === source) {
        return index;
      }
    }

    return -1;
  };
};

// The injector can resolve a provider for the token before the declaration that received the bindings.
export const getPointDirective = (point: MockedDebugNode, template: AnyType<unknown>) => {
  const directives = getIvyDirectives(point);
  const index = getDeclarationIndex(template)(point);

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
