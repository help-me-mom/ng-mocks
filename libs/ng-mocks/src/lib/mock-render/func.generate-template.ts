// Angular rejects closing tags for HTML void elements.
export const voidElement = /^(area|base|br|col|embed|hr|img|input|link|meta|param|source|track|wbr)$/i;

type TemplateBindings = {
  aliases: ReadonlyMap<string, unknown>;
  attribute?: string;
  signalTarget?: string;
  selector?: string;
  privateInputs?: ReadonlyMap<string, string>;
  scope?: number;
  pipeName?: string;
  inputs: string[];
  outputs: string[];
};

export const generatePipeTemplate = (name: string): string => `{{ $implicit | ${name} }}`;

export const isStylingInput = (declaration: object, name: string) =>
  (name === 'class' || name === 'style') && ('ɵdir' in declaration || 'ɵcmp' in declaration);

export default (
  declaration: string | object,
  { aliases, attribute, selector, privateInputs, scope, pipeName, inputs, outputs, signalTarget }: TemplateBindings,
): string => {
  let mockTemplate = '';

  if (typeof declaration === 'string') {
    mockTemplate = declaration;
  } else if (pipeName) {
    mockTemplate = generatePipeTemplate(pipeName);
  } else if (selector) {
    mockTemplate += `<${selector}`;
    if (attribute) {
      mockTemplate += ` ${attribute}`;
    }
    if (signalTarget) {
      mockTemplate += ` #${signalTarget}`;
    }
    if (scope !== undefined) {
      mockTemplate += ` ng-mocks-scope="${scope}"`;
    }
    for (const input of inputs) {
      // A dashed input name would be parsed as a subtraction.
      const expression = aliases.has(input) ? `__ngMocksAlias('${input}')` : `this['${input}']`;
      // Ivy forwards attribute bindings to template inputs without changing selector matches.
      const prefix = selector === 'ng-template' && isStylingInput(declaration, input) ? 'attr.' : '';
      mockTemplate += ` [${prefix}${privateInputs?.get(input) ?? input}]="${expression}"`;
    }
    for (const output of outputs) {
      mockTemplate += ` (${output})="__ngMocksOutput('${output}', $event)"`;
    }
    mockTemplate += voidElement.test(selector) ? '>' : `></${selector}>`;
  }

  return mockTemplate;
};
