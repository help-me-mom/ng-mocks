import { DebugNode, Type } from '@angular/core';

import coreForm from '../../common/core.form';
import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import collectDeclarations from '../../resolve/collect-declarations';
import { hasTemplateBinding } from '../crawl/detect-selectors-from-node';
import { getIvyDirectives } from '../func.parse-provider-tokens-directives';

export const getFormFieldInputs = (source: unknown) => {
  // TestBed can rename the export without changing Angular's form field binding.
  const field = collectDeclarations(source).Directive;
  if (!field || field.exportAs !== 'formField') {
    return [];
  }
  const metadata = coreReflectDirectiveResolve(source);
  if (
    metadata.selector !== '[formField]' ||
    !metadata.providers?.some(
      provider =>
        provider && typeof provider === 'object' && 'provide' in provider && provider.provide === coreForm.NgControl,
    )
  ) {
    return [];
  }

  return metadata.inputs!;
};

export default <T>(
  el: DebugNode,
  read: (instance: unknown, declaration?: Type<unknown>) => T | undefined,
): T | undefined => {
  const directives = getIvyDirectives(el);
  if (!directives?.view) {
    return undefined;
  }
  const { node, view, declaration } = directives;

  // Input tables advertise unbound inputs too. Read only rendered local bindings,
  // without constructing DI providers or consulting an ancestor's forms control.
  const tables = [node.inputs, node.hostDirectiveInputs];
  for (let tableIndex = 0; tableIndex < tables.length; tableIndex += 1) {
    const table = tables[tableIndex];
    if (!table) {
      continue;
    }
    const hostDirective = tableIndex === 1;
    for (const alias of Object.keys(table)) {
      if (!hasTemplateBinding(el, alias)) {
        continue;
      }
      const entries = table[alias]!;
      for (let position = 0; position < entries.length; position += hostDirective ? 2 : 1) {
        const index = entries[position];
        const publicName = hostDirective ? entries[position + 1] : alias;
        if (
          publicName !== 'formField' ||
          typeof index !== 'number' ||
          index < node.directiveStart ||
          index >= node.directiveEnd
        ) {
          continue;
        }
        const result = read(view[index], declaration(index));
        if (result !== undefined) {
          return result;
        }
      }
    }
  }

  return undefined;
};
