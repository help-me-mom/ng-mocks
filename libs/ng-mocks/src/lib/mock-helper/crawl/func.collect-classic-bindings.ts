import funcGetType from '../../common/func.get-type';
import { resolveQueuedValue } from '../../common/ng-mocks-override-queue';
import { MockedDebugNode } from '../../mock-render/types';
import collectDeclarations from '../../resolve/collect-declarations';

import funcGetPublicProviderKeys from './func.get-public-provider-keys';

interface ClassicOutput {
  eventName: string;
  target?: string;
}

export interface ClassicElement {
  element: {
    name?: string;
    template?: unknown;
    attrs?: Array<[unknown, string, string]>;
    publicProviders: Record<string, { outputs?: ClassicOutput[] }>;
  };
  bindings?: Array<{ flags: number; name: string }>;
  outputs?: ClassicOutput[];
}

// View Engine's DomElementSchemaRegistry maps template names to native properties.
const propertyNames = new Map([
  ['class', 'className'],
  ['for', 'htmlFor'],
  ['formaction', 'formAction'],
  ['innerHtml', 'innerHTML'],
  ['readonly', 'readOnly'],
  ['tabindex', 'tabIndex'],
]);

const removeHostBindings = (token: unknown, properties: string[], events: Set<string>) => {
  const type = funcGetType(token);
  const declaration = collectDeclarations(type);
  const host = resolveQueuedValue(type, 'host', (declaration.Component ?? declaration.Directive).host);
  for (const key of Object.keys({ ...declaration.host, ...host })) {
    const name = key.slice(1, -1);
    if (key[0] === '(') {
      events.delete(name);
    } else if (key[0] === '[') {
      // Angular appends host properties after the template bindings. Keep the
      // template entry when both bind the same property.
      const property = propertyNames.get(name) ?? name;
      for (let index = properties.length - 1; index >= 0; index -= 1) {
        if (properties[index] === property) {
          properties.splice(index, 1);
          break;
        }
      }
    }
  }
};

const collectEvents = (node: MockedDebugNode, definition: ClassicElement) => {
  const events = new Set<string>();
  for (const { target, eventName } of definition.outputs ?? []) {
    if (!target) {
      events.add(eventName);
    }
  }
  // An anchor has no element events. Its directives retain their bound outputs.
  if (!definition.element.name) {
    for (const key of funcGetPublicProviderKeys(node)) {
      for (const output of definition.element.publicProviders[key].outputs ?? []) {
        events.add(output.eventName);
      }
    }
  }
  return events;
};

// Keep selector evidence separate from the inputs exposed by getBoundInputs.
export default (node: MockedDebugNode, definition: ClassicElement, tokens: unknown[], names: Set<string>) => {
  const properties: string[] = [];
  for (const { flags, name } of definition.bindings ?? []) {
    // TypeProperty excludes style, class and attr.* writes.
    if (flags & 8) {
      properties.push(name);
    }
  }
  const events = collectEvents(node, definition);
  if (properties.length === 0 && events.size === 0) {
    return undefined;
  }
  for (const token of tokens) {
    removeHostBindings(token, properties, events);
  }
  for (const name of properties) {
    names.add(name);
  }
  for (const name of events) {
    names.add(name);
  }
  // Only try the template spelling when no alternative matches exactly.
  const aliases = new Set(names);
  for (const [attribute, property] of propertyNames) {
    if (properties.indexOf(property) !== -1) {
      aliases.add(attribute);
    }
  }
  return aliases.size > names.size ? aliases : undefined;
};
