import { ChangeDetectionStrategy, Component, Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { extendClass } from '../common/core.helpers';
import coreReflectDirectiveResolve from '../common/core.reflect.directive-resolve';
import { AnyType, DirectiveIo, Type } from '../common/core.types';
import decorateInputs from '../common/decorate.inputs';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import funcGetName from '../common/func.get-name';
import { isNgDef } from '../common/func.is-ng-def';
import { isStandalone } from '../common/func.is-standalone';
import stripSelectorExclusions from '../common/func.strip-selector-exclusions';
import { rememberTemplateOverrides } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';
import resolveHostDirectives from '../resolve/resolve-host-directives';
import resolvePublicBindings from '../resolve/resolve-public-bindings';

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
    [isStandalone(child) ? 'imports' : 'declarations']: [child],
  });
};

export const getTemplateMetadata = (template: AnyType<unknown>): Directive => {
  if (!isNgDef(template, 'c') && !isNgDef(template, 'd')) {
    return {};
  }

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

const matchesBindings = (selector: string, bindings: string[]) =>
  selector.split(',').some(part => {
    // Angular treats an empty attribute value as a presence check.
    const remaining = part
      .trim()
      .replace(/\[([^=\]]+)(?:=(?:""|'')?)?\]/g, (attribute, name: string) =>
        bindings.indexOf(name) === -1 ? attribute : '',
      );

    return stripSelectorExclusions(remaining) === '';
  });

export const getTemplateSelector = (template: Type<unknown>, selector: string | undefined, bindings: string[]) => {
  if (selector === undefined || (selector && !/[\s,.:[\]]/.test(selector))) {
    return { selector };
  }

  // A bound attribute selects the original declaration. A clone would match alongside it.
  if (selector && matchesBindings(selector, bindings)) {
    return { selector: createSelector(template), bound: true };
  }

  return { selector: getMiddlewareSelector(template), middleware: template };
};

export default (template: Type<unknown>): Directive => {
  const testBed: typeof TestBed & { ngMocksSelectors?: Set<Type<unknown>> } = TestBed;
  const meta = { ...coreReflectDirectiveResolve(template), selector: getMiddlewareSelector(template) };
  if (!testBed.ngMocksSelectors?.has(template)) {
    registerTemplateMiddleware(template, meta);
    testBed.ngMocksSelectors?.add(template);
  }
  return meta;
};
