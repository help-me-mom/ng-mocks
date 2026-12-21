import { ChangeDetectionStrategy, Component, Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { extendClass } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { AnyType, DirectiveIo, Type } from '../common/core.types';
import decorateInputs from '../common/decorate.inputs';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import funcGetName from '../common/func.get-name';
import { readMockOf } from '../common/func.get-source-of-mock';
import { isNgDef } from '../common/func.is-ng-def';
import { isStandalone } from '../common/func.is-standalone';
import { splitSelectors, unescapeAttribute } from '../common/func.matching-selectors';
import stripSelectorExclusions from '../common/func.strip-selector-exclusions';
import { hasBindingOverrides, rememberTemplateOverrides } from '../common/ng-mocks-template-overrides';
import { getTestModuleOptions } from '../common/ng-mocks-test-module-metadata';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import resolveHostDirectives from '../resolve/resolve-host-directives';
import resolvePublicBindings from '../resolve/resolve-public-bindings';

import { isStylingInput } from './func.generate-template';
import funcInheritDefinition from './func.inherit-definition';

const registerTemplateMiddleware = (template: Type<unknown>, meta: Directive): void => {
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
  // Angular JIT only preserves signal flags through property decorators.
  decorateInputs(
    child,
    set.inputs.filter((input: DirectiveIo) => funcDirectiveIoParse(input).isSignal),
  );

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
  TestBed.configureTestingModule({
    ...getTestModuleOptions(),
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

const matchSelector = (selector: string, inputs: string[], bindings: string[]) => {
  let fallback: { tag: string; attribute?: string } | undefined;
  for (const part of splitSelectors(selector)) {
    const tag = hostTag.exec(part)?.[1];
    // Angular treats an empty attribute value as a presence check.
    const remaining = part
      .trim()
      .replace(/\[([^=\]]+)(?:=(?:""|'')?)?\]/g, (attribute, name: string) =>
        bindings.indexOf(unescapeAttribute(name)) === -1 ? attribute : '',
      );

    const { required, attribute } = matchControl(tag, stripSelectorExclusions(remaining), inputs);
    if (!required || required === tag) {
      return { tag, attribute, matches: true };
    }
    if (tag && !fallback) {
      fallback = { tag, attribute };
    }
  }
  return { ...fallback, matches: false };
};

const isElementSelector = (selector: string) => !!selector && !/[\s,.#:[\]]/.test(selector);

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
  const { tag, attribute, matches } = matchSelector(selector, inputs, bindings);
  if (selector && matches) {
    return tag ? { selector: tag, attribute } : { selector: createSelector(template), bound: true };
  }

  // An unbound selector attribute must not write an empty string to the original input.
  const name = getMiddlewareSelector(template);
  return { selector: tag ?? name, attribute: tag && (attribute ? `${attribute} ${name}` : name), middleware: template };
};

export default (template: Type<unknown>): Directive => {
  const testBed: typeof TestBed & { ngMocksSelectors?: Set<Type<unknown>> } = TestBed;
  const original = coreReflectDirectiveResolve(template);
  const name = getMiddlewareSelector(template);
  // View Engine compiles a separate component host from the first selector.
  // Keep the generic selectors for factories installed before a selector override.
  const tag = hostTag.exec(original.selector ?? '')?.[1];
  const selector = `${name},[${name}]`;
  const meta = { ...original, selector: tag ? `${tag}[${name}],${selector}` : selector };
  if (!testBed.ngMocksSelectors?.has(template)) {
    registerTemplateMiddleware(template, meta);
    testBed.ngMocksSelectors?.add(template);
  }
  return meta;
};
