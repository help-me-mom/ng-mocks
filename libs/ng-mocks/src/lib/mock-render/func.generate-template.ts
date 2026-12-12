import coreReflectPipeResolve from '../common/core.reflect.pipe-resolve';
import { isNgDef } from '../common/func.is-ng-def';

type TemplateBindings = {
  selector?: string;
  bindings: unknown[] | null | undefined;
  inputs: string[];
  outputs: string[];
};

export default (declaration: unknown, { selector, bindings, inputs, outputs }: TemplateBindings): string => {
  let mockTemplate = '';

  if (typeof declaration === 'string') {
    mockTemplate = declaration;
  } else if (isNgDef(declaration, 'p') && bindings && bindings.indexOf('$implicit') !== -1) {
    mockTemplate = `{{ $implicit | ${coreReflectPipeResolve(declaration).name} }}`;
  } else if (selector) {
    mockTemplate += `<${selector}`;
    for (const input of inputs) {
      // A dashed input name would be parsed as a subtraction.
      mockTemplate += ` [${input}]="this['${input}']"`;
    }
    for (const output of outputs) {
      if (bindings && bindings.indexOf(output) !== -1) {
        mockTemplate += ` (${output})="__ngMocksOutput('${output}', $event)"`;
      }
    }
    mockTemplate += `></${selector}>`;
  }

  return mockTemplate;
};
