import coreReflectPipeResolve from '../common/core.reflect.pipe-resolve';
import { DirectiveIo } from '../common/core.types';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import { isNgDef } from '../common/func.is-ng-def';

const generateTemplateAttrWrap = (prop: string, type: 'i' | 'o') => (type === 'i' ? `[${prop}]` : `(${prop})`);

const generateTemplateAttrWithParams = (prop: string, type: 'i' | 'o'): string => {
  let tpl = ` ${generateTemplateAttrWrap(prop, type)}="`;
  // A dashed input name would be parsed as a subtraction.
  tpl += type === 'i' ? `this['${prop}']` : `__ngMocksOutput('${prop}', $event)`;
  tpl += '"';

  return tpl;
};

const generateTemplateAttr = (bindings: null | undefined | any[], attr: Array<DirectiveIo>, type: 'i' | 'o') => {
  // unprovided params for inputs should render empty placeholders
  if (!bindings && type === 'o') {
    return '';
  }

  let mockTemplate = '';
  for (const definition of attr) {
    const { name, alias } = funcDirectiveIoParse(definition);
    const publicName = alias || name;

    mockTemplate +=
      bindings && bindings.indexOf(publicName) === -1 ? '' : generateTemplateAttrWithParams(publicName, type);
  }

  return mockTemplate;
};

export default (declaration: any, { selector, bindings, inputs, outputs }: any): string => {
  let mockTemplate = '';

  // istanbul ignore else
  if (typeof declaration === 'string') {
    mockTemplate = declaration;
  } else if (isNgDef(declaration, 'p') && bindings && bindings.indexOf('$implicit') !== -1) {
    mockTemplate = `{{ $implicit | ${coreReflectPipeResolve(declaration).name} }}`;
  } else if (selector) {
    mockTemplate += `<${selector}`;
    mockTemplate += generateTemplateAttr(bindings, inputs, 'i');
    mockTemplate += generateTemplateAttr(bindings, outputs, 'o');
    mockTemplate += `></${selector}>`;
  }

  return mockTemplate;
};
