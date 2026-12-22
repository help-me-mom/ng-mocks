import { ChangeDetectionStrategy, Component, Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { extendClass } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { AnyType, DirectiveIo, Type } from '../common/core.types';
import decorateInputs from '../common/decorate.inputs';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import funcGetName from '../common/func.get-name';
import { getRegisteredDeclaration } from '../common/func.get-registered-declaration';
import { readMockOf } from '../common/func.get-source-of-mock';
import { isNgDef } from '../common/func.is-ng-def';
import { isStandalone } from '../common/func.is-standalone';
import matchingSelectors, {
  expandSelectorIds,
  SelectorAttributes,
  splitSelectors,
  unescapeAttribute,
} from '../common/func.matching-selectors';
import { getComponentAnnotation } from '../common/func.reflect-component-type';
import stripSelectorExclusions from '../common/func.strip-selector-exclusions';
import {
  getActiveComponent,
  hasBindingOverrides,
  rememberTemplateOverrides,
} from '../common/ng-mocks-template-overrides';
import { configureRenderModule } from '../common/ng-mocks-test-module-metadata';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import resolveHostDirectives from '../resolve/resolve-host-directives';
import resolvePublicBindings from '../resolve/resolve-public-bindings';

import { isStylingInput } from './func.generate-template';
import funcInheritDefinition from './func.inherit-definition';

const registerTemplateMiddleware = (
  template: Type<unknown>,
  meta: Directive,
  privateInputs?: Map<string, string>,
): void => {
  const child = extendClass(template);

  const alias = {
    provide: template,
    useExisting: child,
  };
  meta.providers = [...(meta.providers || []), alias];

  // https://github.com/help-me-mom/ng-mocks/issues/1876
  // We need to apply overrides to our cloned declaration.
  let set: any = {};
  try {
    const ngMocksOverrides: Map<any, any> = (TestBed as any).ngMocksOverrides;
    const { override } = ngMocksOverrides.get(template);
    set = { ...override.set };
    set.providers = set.providers ? [...set.providers, alias] : meta.providers;
  } catch {
    // nothing to do
  }

  // Reflection puts the active field first. Copying a shadowed field into
  // the same class would let Angular select it instead during compilation.
  const bindings = { ...meta, ...set };
  for (const key of ['inputs', 'outputs'] as const) {
    set[key] = resolvePublicBindings(bindings[key] ?? []);
  }
  // Property decorators take priority over inherited input aliases.
  const properties: DirectiveIo[] = [];
  for (const input of set.inputs) {
    const binding = funcDirectiveIoParse(input);
    const alias = privateInputs?.get(binding.alias || binding.name);
    if (alias) {
      properties.push({ ...binding, alias });
    } else if (binding.isSignal) {
      properties.push(input);
    }
  }
  decorateInputs(child, properties);

  if (isNgDef(template, 'c')) {
    Component({
      // The compiled definition restores the effective strategy after reflection,
      // while this default preserves behavior without compiled metadata.
      changeDetection: ChangeDetectionStrategy.Default,
      ...meta,
      ...set,
    })(child);
  } else {
    Directive({
      ...meta,
      ...set,
    })(child);
  }
  funcInheritDefinition(child, template);
  rememberTemplateOverrides(alias);
  configureRenderModule({
    [isStandalone(child) ? 'imports' : 'declarations']: [child],
  });
};

// Generated decorators can reverse binding order and use forwarding properties
// for inherited aliases. The mock records its original fields at creation.
export const getRenderBindings = (type: Type<unknown>, meta: Directive, key: 'inputs' | 'outputs'): DirectiveIo[] => {
  const active = meta[key];
  // A subclass can add bindings that the base mock did not generate.
  if (!active || !readMockOf(type) || !Object.prototype.hasOwnProperty.call(type.prototype, '__ngMocksConfig')) {
    return active ?? [];
  }
  const original: DirectiveIo[] = type.prototype.__ngMocksConfig[key] ?? active;
  if (!hasBindingOverrides(type)) {
    return original;
  }
  const remaining = new Map<string, DirectiveIo>();
  for (let index = 0; index < active.length; index += 1) {
    const binding = active[index];
    const { name, alias } = funcDirectiveIoParse(binding);
    remaining.set(alias || name, binding);
  }
  const bindings: DirectiveIo[] = [];
  for (let index = 0; index < original.length; index += 1) {
    const binding = original[index];
    const { name, alias } = funcDirectiveIoParse(binding);
    if (remaining.delete(alias || name)) {
      bindings.push(binding);
    }
  }
  return [...bindings, ...remaining.values()];
};

export const getPublicNames = (definitions: DirectiveIo[]) => {
  // A single public binding can target the declaration and one or more hosts.
  const names: string[] = [];
  const recipients = new Map<string, number>();
  for (let index = 0; index < definitions.length; index += 1) {
    const { name, alias } = funcDirectiveIoParse(definitions[index]);
    const key = alias || name;
    const count = recipients.get(key) || 0;
    if (!count) {
      names.push(key);
    }
    recipients.set(key, count + 1);
  }

  return { names, recipients };
};

export const getInputBindings = (inputs: DirectiveIo[], bindings?: unknown[] | null) => {
  const signals = new Map<string, string>();
  const aliases = new Map<string, string>();
  for (let index = 0; index < inputs.length; index += 1) {
    const { name, alias, isSignal } = funcDirectiveIoParse(inputs[index]);
    if (alias && (!bindings || bindings.indexOf(alias) !== -1)) {
      // When inherited aliases target one field, the last initial binding wins.
      aliases.set(name, alias);
    }
    if (isSignal) {
      signals.set(alias || name, name);
    }
  }

  return { aliases, signals };
};

export const getTemplateMetadata = (template: AnyType<unknown>): Directive => {
  const meta = coreReflectDirectiveResolve(template);
  // The wrapper binds all exposures. A generated declaration inherits its own hosts.
  return { ...meta, selector: meta.selector ?? '', hostDirectives: resolveHostDirectives(template) };
};

const createSelector = (template: Type<unknown>) => `ng-mocks-${funcGetName(template)}-${ngMocksUniverse.index()}`;

// Each class keeps its tag across factories and resets, even when class names coincide.
const middlewareSelectors = getGlobalState('render:selectors', () => new WeakMap<Type<unknown>, string>());
const getMiddlewareSelector = (template: Type<unknown>) => {
  let selector = middlewareSelectors.get(template);
  if (!selector) {
    selector = createSelector(template);
    middlewareSelectors.set(template, selector);
  }
  return selector;
};

// These selector attributes determine which native form control Angular creates.
const matchControl = (tag: string | undefined, required: string, inputs: string[]) => {
  if (tag === 'input' || tag === 'button') {
    const type = /\[type=["']?([\w-]+)["']?\]/.exec(required);
    if (type) {
      // A literal would also initialize a declaration input with the same public name.
      if (inputs.indexOf('type') !== -1) {
        return { required, attribute: `[attr.type]="'${type[1]}'"` };
      }
      return { required: required.replace(type[0], ''), attribute: `type="${type[1]}"` };
    }
  }
  const multiple = tag === 'select' && /\[multiple(?:=["']?([\w-]*)["']?)?\]/.exec(required);
  if (multiple) {
    const value = multiple[1] ?? '';
    if (inputs.indexOf('multiple') !== -1) {
      return { required, attribute: `[attr.multiple]="'${value}'"` };
    }
    return { required: required.replace(multiple[0], ''), attribute: value ? `multiple="${value}"` : 'multiple' };
  }
  return { required };
};

// Custom elements keep their generated selector. Native hosts and Angular
// anchors determine which properties and injection tokens are available.
const hostTag = /^\s*(ng-template|ng-container|[a-z][a-z0-9]*)(?=$|[.#:[\s])/i;

// Keep generated wrappers for complex custom selectors. When a native
// alternative is present, a matching custom host can avoid an input write.
const selectHostPattern = (parts: string[]) => {
  if (parts.length > 1) {
    for (const part of parts) {
      if (hostTag.test(part)) {
        return /^\s*([a-z][a-z0-9-]*)(?=$|[.#:[\s])/i;
      }
    }
  }
  return hostTag;
};

// A complementary selector such as button:not(.primary) can match if the
// wrapper drops a marker. A literal must never initialize an omitted input.
const matchMarkers = (tag: string, required: string, inputs: string[], host?: SelectorAttributes) => {
  const attributes = new Set<string>();
  const classes: string[] = [];
  const bindings = new Set<string>();
  const literals: string[] = [];
  let matches = true;
  let canBind = true;
  const rest = required.replace(
    /\[([\w-]+)(?:=["']?([^\]"'<>{}]*)["']?)?\]|\.([\w-]+)/g,
    (_, name: string, value: string, cssClass: string) => {
      if (inputs.indexOf(cssClass ? 'class' : name) !== -1) {
        matches = false;
        if (name && !value && name !== 'class' && name !== 'style') {
          bindings.add(`[${name}]=""`);
        } else {
          canBind = false;
          if (name && value) {
            literals.push(name);
          }
        }
        return '';
      }
      if (cssClass) {
        classes.push(cssClass);
        host?.classes.add(cssClass.toLowerCase());
      } else {
        host?.names.add(name);
        host?.values.set(name, value || '');
        attributes.add(value ? `${name}="${value.replace(/&/g, '&amp;')}"` : name);
      }
      return '';
    },
  );
  if (rest !== tag) {
    return undefined;
  }
  if (classes.length > 0) {
    attributes.add(`class="${classes.join(' ')}"`);
  }
  return {
    matches,
    literals,
    attribute: [...attributes].join(' '),
    empty: canBind ? [...bindings].join(' ') : undefined,
  };
};

const isElementSelector = (selector: string) => !!selector && !/[\s,.#:[\]]/.test(selector);

// Angular treats an empty attribute value as a presence check.
const unboundMarkers = (part: string, bindings: string[]) =>
  part.replace(/\[([^=\]]+)(?:=(?:""|'')?)?\]/g, (attribute, name: string) =>
    bindings.indexOf(unescapeAttribute(name)) === -1 ? attribute : '',
  );

// A class or attribute alternative can preserve the native host without
// initializing an omitted input. Check exclusions against that actual host.
const matchAlternative = (
  tag: string,
  control: string | undefined,
  parts: string[],
  inputs: string[],
  bindings: string[],
) => {
  for (const part of parts) {
    if (!/^\s*[.#[]/.test(part)) {
      continue;
    }
    const host: SelectorAttributes = { tag, names: new Set(bindings), values: new Map(), classes: new Set() };
    const required = expandSelectorIds(unboundMarkers(stripSelectorExclusions(part.trim()), bindings));
    // Keep the native control type when the alternative only supplies its class.
    const literal = control && !control.startsWith('[');
    const markers = matchMarkers('', literal ? `[${control}]${required}` : required, inputs, host);
    if (markers?.matches && matchingSelectors(part, host).length > 0) {
      const attribute = control && !literal ? `${control} ${markers.attribute}` : markers.attribute;
      return { tag, attribute, matches: true };
    }
  }
  return undefined;
};

// A literal marker would overwrite an input, but dropping it can select
// another component on the same host. Only that conflict needs an isolated tag.
const hasCompetingComponent = (template: Type<unknown>, host: SelectorAttributes) =>
  isNgDef(template, 'c') &&
  getRegisteredDeclaration(template, 'public', candidate => {
    const component = getComponentAnnotation(candidate);
    if (!component && !isNgDef(candidate, 'c')) {
      return false;
    }
    const meta = getActiveComponent(candidate, component ?? coreReflectDirectiveResolve(candidate));
    return !!meta.selector && matchingSelectors(meta.selector, host).length > 0;
  });

const matchSelector = (
  template: Type<unknown>,
  selector: string,
  inputs: string[],
  bindings: string[],
): { tag?: string; attribute?: string; literals?: string[]; matches: boolean } => {
  let fallback: { tag: string; attribute?: string } | undefined;
  let nativeHost: SelectorAttributes | undefined;
  let literals: string[] | undefined;
  let control: string | undefined;
  let empty: string | undefined;
  const parts = splitSelectors(selector);
  const pattern = selectHostPattern(parts);
  for (const part of parts) {
    const tag = pattern.exec(part)?.[1];
    const remaining = unboundMarkers(part.trim(), bindings);
    const { required, attribute } = matchControl(tag, stripSelectorExclusions(remaining), inputs);
    if (!required || required === tag) {
      return { tag, attribute, matches: true };
    }
    if (!tag) {
      // Attribute-only components also share the generated host with sibling selectors.
      if (!fallback && required.startsWith('[')) {
        const names = matchMarkers('', expandSelectorIds(required), inputs)?.literals;
        if (names?.length) {
          literals ??= [];
          literals.push(...names);
        }
      }
      continue;
    }
    const markers = matchMarkers(tag, expandSelectorIds(required), inputs);
    const extra = markers?.attribute;
    const host = { tag, attribute: attribute && extra ? `${attribute} ${extra}` : attribute || extra };
    if (markers?.matches) {
      return { ...host, matches: true };
    }
    if (!fallback && hostTag.test(tag)) {
      // The generated declaration still needs markers that do not initialize inputs.
      fallback = host;
      control = attribute;
      empty = markers?.empty;
      if (markers && !empty) {
        literals = markers.literals;
        nativeHost = { tag, names: new Set(bindings), values: new Map(), classes: new Set() };
        matchMarkers(tag, expandSelectorIds(stripSelectorExclusions(remaining)), inputs, nativeHost);
      }
    }
  }
  if (fallback && parts.length > 1) {
    const alternative = matchAlternative(fallback.tag, control, parts, inputs, bindings);
    if (alternative) {
      return alternative;
    }
  }
  // Angular matches a presence selector before discarding an empty binding.
  // This keeps the original host and omits the write to its default input.
  if (fallback && empty) {
    return {
      tag: fallback.tag,
      attribute: fallback.attribute ? `${fallback.attribute} ${empty}` : empty,
      matches: true,
    };
  }
  const isolate = nativeHost && hasCompetingComponent(template, nativeHost);
  const host = isolate ? undefined : fallback;
  if (literals?.length && (!host || !('ɵcmp' in template))) {
    // View Engine registers one child for all factories. Reserve the aliases
    // even if the first factory omits the corresponding inputs.
    const names = new Set('ɵcmp' in template ? bindings : literals);
    if (hasCompetingComponent(template, { names, values: new Map(), classes: new Set() })) {
      return { ...host, literals, matches: false };
    }
  }
  return { ...host, matches: false };
};

export const getTemplateSelector = (
  template: Type<unknown>,
  selector: string | undefined,
  inputs: string[],
  boundInputs: string[],
  boundOutputs: string[],
) => {
  if (selector === undefined || isElementSelector(selector)) {
    return { selector };
  }

  // Ivy forwards styling inputs separately from selector attributes.
  // View Engine matches these bindings directly. Listeners match in both.
  const bindings = [...boundOutputs];
  for (let index = 0; index < boundInputs.length; index += 1) {
    const name = boundInputs[index];
    if (isStylingInput(template, name)) {
      continue;
    }
    bindings.push(name);
  }

  // A bound attribute selects the original declaration. A clone would match alongside it.
  const { tag, attribute, matches, literals } = matchSelector(template, selector, inputs, bindings);
  if (selector && matches) {
    return tag ? { selector: tag, attribute } : { selector: createSelector(template), bound: true };
  }

  // An unbound selector attribute must not write an empty string to the original input.
  const name = getMiddlewareSelector(template);
  // An attribute-only sibling can also match [variant] on the isolated tag.
  // Keep the original public binding on every non-conflicting host.
  let directInputs: string[] | undefined;
  let privateInputs: Map<string, string> | undefined;
  if (literals?.length) {
    for (const literal of new Set(literals)) {
      if ('ɵcmp' in template) {
        if (boundInputs.indexOf(literal) !== -1) {
          directInputs ??= [];
          directInputs.push(literal);
        }
      } else {
        // View Engine needs a template binding to the generated selector.
        privateInputs ??= new Map();
        privateInputs.set(literal, `${name}-${literal}`);
      }
    }
  }
  return {
    selector: tag ?? name,
    attribute: tag && (attribute ? `${attribute} ${name}` : name),
    middleware: template,
    directInputs,
    privateInputs,
  };
};

export default (template: Type<unknown>, privateInputs?: Map<string, string>): Directive => {
  const testBed: typeof TestBed & { ngMocksSelectors?: Set<Type<unknown>> } = TestBed;
  const original = coreReflectDirectiveResolve(template);
  const name = getMiddlewareSelector(template);
  // View Engine compiles a separate component host from the first selector.
  // Keep the generic selectors for factories installed before a selector override.
  const tag = hostTag.exec(original.selector ?? '')?.[1];
  const selector = `${name},[${name}]`;
  const meta = { ...original, selector: tag ? `${tag}[${name}],${selector}` : selector };
  if (!testBed.ngMocksSelectors?.has(template)) {
    registerTemplateMiddleware(template, meta, privateInputs);
    testBed.ngMocksSelectors?.add(template);
  }
  return meta;
};
