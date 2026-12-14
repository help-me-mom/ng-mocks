import coreInjector from '../../common/core.injector';
import { AnyType, Type } from '../../common/core.types';
import { getSourceOfMock } from '../../common/func.get-source-of-mock';
import { isNgDef } from '../../common/func.is-ng-def';
import { getTemplateMiddleware } from '../../common/ng-mocks-template-overrides';
import { MockedDebugNode } from '../../mock-render/types';
import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';
import { getDirectiveTokens } from '../func.parse-provider-tokens-directives';

// A component or directive can also be a provider on an unrelated node.
export const matchDeclaration = (source: Type<unknown>) => {
  if (!isNgDef(source, 'c') && !isNgDef(source, 'd')) {
    return undefined;
  }
  const middleware = getTemplateMiddleware(source);
  return (node: MockedDebugNode) =>
    getDirectiveTokens(node).some(
      token =>
        token === source ||
        token === middleware ||
        (typeof token === 'function' && helperExtractPropertyDescriptor(token, 'mockOf')?.value === source),
    );
};

export default (declaration: AnyType<any>): ((node: MockedDebugNode) => boolean) => {
  const source = getSourceOfMock(declaration);

  return (
    matchDeclaration(source) ??
    (node => !!node && node.providerTokens.indexOf(source) !== -1 && coreInjector(source, node.injector) !== undefined)
  );
};
