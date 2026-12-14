type TemplateBindings = {
  selector?: string;
  scope?: number;
  pipeName?: string;
  inputs: string[];
  outputs: string[];
};

export const generatePipeTemplate = (name: string): string => `{{ $implicit | ${name} }}`;

export default (declaration: unknown, { selector, scope, pipeName, inputs, outputs }: TemplateBindings): string => {
  let mockTemplate = '';

  if (typeof declaration === 'string') {
    mockTemplate = declaration;
  } else if (pipeName) {
    mockTemplate = generatePipeTemplate(pipeName);
  } else if (selector) {
    mockTemplate += `<${selector}`;
    if (scope !== undefined) {
      mockTemplate += ` ng-mocks-scope="${scope}"`;
    }
    for (const input of inputs) {
      // A dashed input name would be parsed as a subtraction.
      mockTemplate += ` [${input}]="this['${input}']"`;
    }
    for (const output of outputs) {
      mockTemplate += ` (${output})="__ngMocksOutput('${output}', $event)"`;
    }
    mockTemplate += `></${selector}>`;
  }

  return mockTemplate;
};
