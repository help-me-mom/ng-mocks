/* eslint-disable max-lines */

import { Directive, ɵReflectionCapabilities as ReflectionCapabilities } from '@angular/core';
import * as angularCore from '@angular/core';

import coreDefineProperty from '../common/core.define-property';
import { AnyDeclaration, AnyType, DirectiveIo, Type } from '../common/core.types';
import funcDirectiveIoBuild from '../common/func.directive-io-build';
import funcDirectiveIoParse from '../common/func.directive-io-parse';
import funcReflectComponentType, { isComponentPending } from '../common/func.reflect-component-type';
import { getCallerHosts, resolveQueuedBindings, resolveQueuedValue } from '../common/ng-mocks-override-queue';
import {
  getBindingOverrides,
  hasBindingOverrides,
  hasInheritedBindingOverrides,
  resolveTemplateOverride,
} from '../common/ng-mocks-template-overrides';

import { getCompiledField, orderBindings } from './resolve-public-bindings';

interface ClassBindings {
  type: Type<unknown>;
  inputs: DirectiveIo[];
  outputs: DirectiveIo[];
  parent?: ClassBindings;
}

interface Declaration {
  host: Record<string, string | undefined>;
  hostBindings: Array<[string, string?, ...any[]]>;
  hostListeners: Array<[string, string?, ...any[]]>;
  hostDirectives?: Directive['hostDirectives'];
  hostParent?: {
    type: Type<unknown>;
    inheritedAnnotation?: Directive['hostDirectives'];
  };
  attributes: string[];
  inputs: Array<DirectiveIo>;
  outputs: Array<DirectiveIo>;
  queries: Record<string, any>;
  decorators: Array<'Injectable' | 'Pipe' | 'Directive' | 'Component' | 'NgModule'>;
  standalone?: boolean;
  [key: string]: any;
}

const pushDecorator = (decorators: string[], ngMetadataName: string): void => {
  // Normalize the category only; Service has its own provider metadata.
  const decorator = ngMetadataName === 'Service' ? 'Injectable' : ngMetadataName;
  const deleteIndex = decorators.indexOf(decorator);
  if (deleteIndex !== -1) {
    decorators.splice(deleteIndex, 1);
  }
  if (
    decorator === 'Injectable' ||
    decorator === 'Pipe' ||
    decorator === 'Directive' ||
    decorator === 'Component' ||
    decorator === 'NgModule'
  ) {
    decorators.push(decorator);
  }
};

const createDeclarations = (parent: Partial<Declaration>): Declaration => ({
  host: parent.host ? { ...parent.host } : {},
  hostBindings: parent.hostBindings ? [...parent.hostBindings] : [],
  hostListeners: parent.hostListeners ? [...parent.hostListeners] : [],
  hostParent: undefined,
  attributes: parent.attributes ? [...parent.attributes] : [],
  inputs: [],
  outputs: [],
  // Query names can shadow inherited Object methods.
  queries: Object.create(null),
  decorators: parent.decorators ? [...parent.decorators] : [],
});

const parseParameters = (
  def: {
    __parameters__?: Array<null | Array<
      | {
          attributeName: string;
          ngMetadataName: 'Attribute';
        }
      | {
          token: AnyDeclaration<any>;
          ngMetadataName: 'Inject';
        }
      | {
          ngMetadataName: 'Optional';
        }
    >>;
  },
  declaration: Declaration,
): void => {
  if (Object.prototype.hasOwnProperty.call(def, '__parameters__') && def.__parameters__) {
    for (const decorators of def.__parameters__) {
      for (const decorator of decorators || []) {
        if (
          decorator.ngMetadataName === 'Attribute' &&
          declaration.attributes.indexOf(decorator.attributeName) === -1
        ) {
          declaration.attributes.push(decorator.attributeName);
        }
      }
    }
  }
};

const parseAnnotations = (
  def: {
    __annotations__?: Array<{
      ngMetadataName?: string;
    }>;
  },
  declaration: Declaration,
): void => {
  if (Object.prototype.hasOwnProperty.call(def, '__annotations__') && def.__annotations__) {
    for (const annotation of def.__annotations__) {
      const ngMetadataName = annotation?.ngMetadataName;
      if (!ngMetadataName) {
        continue;
      }
      declaration[ngMetadataName] = { ...annotation, attributes: declaration.attributes };
      pushDecorator(declaration.decorators, ngMetadataName);
    }
  }
};

const parseDecorators = (
  def: {
    decorators?: Array<{
      args?: [any];
      type?: {
        prototype?: {
          ngMetadataName?: string;
        };
      };
    }>;
  },
  declaration: Declaration,
): void => {
  if (Object.prototype.hasOwnProperty.call(def, 'decorators') && def.decorators) {
    for (const decorator of def.decorators) {
      const ngMetadataName = decorator?.type?.prototype?.ngMetadataName;
      if (!ngMetadataName) {
        continue;
      }
      declaration[ngMetadataName] = decorator.args ? { ...decorator.args[0] } : {};
      pushDecorator(declaration.decorators, ngMetadataName);
    }
  }
};

const findDirectiveIoIndex = (definitions: DirectiveIo[], definition: DirectiveIo): number => {
  const { name, alias } = funcDirectiveIoParse(definition);
  for (let index = 0; index < definitions.length; index += 1) {
    const existing = definitions[index];
    if (existing === definition) {
      return index;
    }
    const parsed = funcDirectiveIoParse(existing);
    if (parsed.name === name && parsed.alias === alias) {
      return index;
    }
  }

  return -1;
};

const addUniqueDirectiveIo = (
  declaration: Declaration,
  key: 'inputs' | 'outputs',
  name: string,
  alias: string | undefined,
  required: boolean | undefined,
  isSignal?: boolean,
  transform?: (value: any) => any,
): void => {
  const normalizedDef = funcDirectiveIoBuild({ name, alias, required, isSignal, transform });
  const index = findDirectiveIoIndex(declaration[key], normalizedDef);
  if (index === -1) {
    declaration[key].unshift(normalizedDef);

    return;
  }

  const def = declaration[key][index];
  if (def === normalizedDef) {
    return;
  }

  const parsed = funcDirectiveIoParse(def);
  declaration[key][index] = funcDirectiveIoBuild({
    name,
    alias,
    required: parsed.required ?? required,
    isSignal: parsed.isSignal ?? isSignal,
    transform: parsed.transform ?? transform,
  });
};

const parsePropMetadataParserFactoryProp =
  (key: 'inputs' | 'outputs') =>
  (
    _: string,
    name: string,
    decorator: {
      alias?: string;
      required?: boolean;
      bindingPropertyName?: string;
      isSignal?: boolean;
      transform?: (value: any) => any;
    },
    declaration: Declaration,
  ): void => {
    const { alias, required, isSignal, transform } = funcDirectiveIoParse({
      name,
      alias: decorator.alias ?? decorator.bindingPropertyName,
      required: decorator.required,
      isSignal: decorator.isSignal || undefined,
      transform: decorator.transform,
    });

    addUniqueDirectiveIo(declaration, key, name, alias, required, isSignal, transform);
  };
const parsePropMetadataParserInput = parsePropMetadataParserFactoryProp('inputs');
const parsePropMetadataParserOutput = parsePropMetadataParserFactoryProp('outputs');

const parsePropMetadataParserFactoryQueryChild =
  (isViewQuery: boolean) =>
  (
    ngMetadataName: string,
    prop: string,
    decorator: {
      descendants?: boolean;
      read?: any;
      selector: string;
      static?: boolean;
    },
    declaration: Declaration,
  ): void => {
    if (!declaration.queries[prop]) {
      declaration.queries[prop] = {
        isViewQuery,
        ngMetadataName,
        selector: decorator.selector,
        ...(decorator.descendants === undefined ? {} : { descendants: decorator.descendants }),
        ...(decorator.read === undefined ? {} : { read: decorator.read }),
        ...(decorator.static === undefined ? {} : { static: decorator.static }),
      };
    }
  };
const parsePropMetadataParserContentChild = parsePropMetadataParserFactoryQueryChild(false);
const parsePropMetadataParserViewChild = parsePropMetadataParserFactoryQueryChild(true);

const parsePropMetadataParserFactoryQueryChildren =
  (isViewQuery: boolean) =>
  (
    ngMetadataName: string,
    prop: string,
    decorator: {
      descendants?: any;
      emitDistinctChangesOnly?: boolean;
      read?: any;
      selector: string;
    },
    declaration: Declaration,
  ): void => {
    if (!declaration.queries[prop]) {
      declaration.queries[prop] = {
        isViewQuery,
        ngMetadataName,
        selector: decorator.selector,
        ...(decorator.descendants === undefined ? {} : { descendants: decorator.descendants }),
        ...(decorator.emitDistinctChangesOnly === undefined
          ? {}
          : { emitDistinctChangesOnly: decorator.emitDistinctChangesOnly }),
        ...(decorator.read === undefined ? {} : { read: decorator.read }),
      };
    }
  };
const parsePropMetadataParserContentChildren = parsePropMetadataParserFactoryQueryChildren(false);
const parsePropMetadataParserViewChildren = parsePropMetadataParserFactoryQueryChildren(true);

const parsePropMetadataParserHostBinding = (
  _: string,
  prop: string,
  decorator: {
    args?: any;
    hostPropertyName?: string;
  },
  declaration: Declaration,
): void => {
  const key = `[${decorator.hostPropertyName || prop}]`;
  if (!declaration.host[key]) {
    declaration.host[key] = prop;
  }
  declaration.hostBindings.push([
    prop,
    decorator.hostPropertyName || prop,
    ...(decorator.args ? [decorator.args] : []),
  ]);
};

const parsePropMetadataParserHostListener = (
  _: string,
  prop: string,
  decorator: {
    args?: any;
    eventName?: string;
  },
  declaration: Declaration,
): void => {
  const key = `(${decorator.eventName || prop})`;
  if (!declaration.host[key]) {
    declaration.host[key] = `${prop}($event)`;
  }
  declaration.hostListeners.push([prop, decorator.eventName || prop, ...(decorator.args ? [decorator.args] : [])]);
};

const parsePropMetadataMap: any = {
  ContentChild: parsePropMetadataParserContentChild,
  ContentChildren: parsePropMetadataParserContentChildren,
  HostBinding: parsePropMetadataParserHostBinding,
  HostListener: parsePropMetadataParserHostListener,
  Input: parsePropMetadataParserInput,
  Output: parsePropMetadataParserOutput,
  ViewChild: parsePropMetadataParserViewChild,
  ViewChildren: parsePropMetadataParserViewChildren,
};

const parsePropMetadata = (
  def: {
    __prop__metadata__?: Record<keyof any, any[]>;
  },
  declaration: Declaration,
): void => {
  if (Object.prototype.hasOwnProperty.call(def, '__prop__metadata__') && def.__prop__metadata__) {
    for (const prop of Object.keys(def.__prop__metadata__)) {
      const decorators: Array<{
        ngMetadataName?: string;
      }> = def.__prop__metadata__[prop];
      for (const decorator of decorators) {
        const ngMetadataName = decorator?.ngMetadataName;
        if (!ngMetadataName) {
          continue;
        }
        parsePropMetadataMap[ngMetadataName]?.(ngMetadataName, prop, decorator, declaration);
      }
    }
  }
};

const { ɵɵHostDirectivesFeature: hostFeature } = { ...angularCore };
export const supportsHostInheritance = () => hostFeature && hostFeature([]).ngInherit;

const inheritsHostDirectives = (
  definition: { hostDirectives?: unknown[] } | undefined,
  local: Directive['hostDirectives'],
): boolean => {
  const compiled = definition && definition.hostDirectives;
  if (!compiled?.length) {
    return false;
  }

  // Angular prepends inherited hosts to the compiled definition. A lazy
  // factory represents the entire local list when it contains a forward reference.
  const localCount = local?.length && typeof compiled[compiled.length - 1] === 'function' ? 1 : (local?.length ?? 0);
  return compiled.length > localCount;
};

const parseHostDirectives = (
  def: object,
  ngDef: { type: Type<unknown>; hostDirectives?: unknown[] } | undefined,
  declaration: Declaration,
  inheritedHosts: Directive['hostDirectives'],
): void => {
  const hosts = declaration.Component?.hostDirectives ?? declaration.Directive?.hostDirectives;
  declaration.hostDirectives = hosts;
  if (!inheritedHosts?.length) {
    return;
  }
  const override = ngDef && resolveTemplateOverride(ngDef.type, !!declaration.Component, true);
  const inherits = ngDef
    ? inheritsHostDirectives(ngDef, override ? override.hostDirectives : hosts)
    : supportsHostInheritance();
  if (inherits) {
    declaration.hostParent = {
      type: Object.getPrototypeOf(def),
      // TestBed can compile a plain class with the annotation from its base.
      inheritedAnnotation: declaration.Component || declaration.Directive ? undefined : inheritedHosts,
    };
    declaration.hostDirectives = [...inheritedHosts, ...(hosts ?? [])];
  }
};

// Older JIT compilers can repeat the public alias as the declared name.
// Trust the runtime field only if class metadata confirms the exact pair.
// Otherwise the runtime name could be minified.
const hasClassInput = (bindings: ClassBindings | undefined, input: DirectiveIo): boolean => {
  for (let owner = bindings; owner; owner = owner.parent) {
    if (
      findDirectiveIoIndex(owner.inputs, input) !== -1 ||
      findDirectiveIoIndex(getBindingOverrides(owner.type, 'inputs'), input) !== -1
    ) {
      return true;
    }
  }

  return false;
};

// Angular's compiled InputFlags.SignalBased value, introduced with signal inputs.
const INPUT_FLAG_SIGNAL_BASED = 1;

const parseNgDef = (
  def: {
    ɵcmp?: any;
    ɵdir?: any;
    ɵpipe?: any;
  },
  declaration: Declaration,
  inheritedHosts: Directive['hostDirectives'],
  pending: boolean,
): Record<string, unknown> | undefined => {
  const ngDef = pending ? undefined : (def.ɵcmp ?? def.ɵdir);
  parseHostDirectives(def, ngDef, declaration, inheritedHosts);

  if (declaration.standalone === undefined && ngDef?.standalone !== undefined) {
    declaration.standalone = ngDef.standalone;
  }
  if (declaration.standalone === undefined && def.ɵpipe?.standalone !== undefined) {
    declaration.standalone = def.ɵpipe.standalone;
  }

  declaration.compiledBindings = { inputs: ngDef?.inputs, outputs: ngDef?.outputs, pending };
  if (!ngDef) {
    return;
  }

  for (const alias of Object.keys(ngDef.inputs || {})) {
    const input = ngDef.inputs[alias];
    const minifiedName = Array.isArray(input) ? input[0] : input;
    const declaredName = ngDef.declaredInputs?.[alias] ?? minifiedName;
    const flags = Array.isArray(input) && typeof input[1] === 'number' ? input[1] : 0;
    const transform = (Array.isArray(input) ? input[2] : undefined) ?? ngDef.inputTransforms?.[minifiedName];
    const {
      name,
      alias: normalizedAlias,
      required,
    } = funcDirectiveIoParse({
      name:
        declaredName === alias &&
        minifiedName !== alias &&
        hasClassInput(declaration.classBindings, { name: minifiedName, alias })
          ? minifiedName
          : declaredName,
      alias,
      required: undefined,
    });

    addUniqueDirectiveIo(
      declaration,
      'inputs',
      name,
      normalizedAlias,
      required,
      flags & INPUT_FLAG_SIGNAL_BASED ? true : undefined,
      transform ?? undefined,
    );
  }

  for (const alias of Object.keys(ngDef.outputs || {})) {
    const {
      name,
      alias: normalizedAlias,
      required,
    } = funcDirectiveIoParse({
      name: ngDef.outputs[alias],
      alias,
      required: undefined,
    });

    addUniqueDirectiveIo(declaration, 'outputs', name, normalizedAlias, required);
  }
  return ngDef.inputs;
};

/**
 * Note: This does not seem to work in every environment (e.g. the tests)
 *       and is therefore a supplementary support for signals.
 */
const parseReflectComponentType = (def: any, declaration: Declaration): void => {
  // Only available in NG 14+
  const mirror = funcReflectComponentType(def);
  if (!mirror) {
    return;
  }

  for (const input of mirror.inputs) {
    const { name, alias, required, isSignal, transform } = funcDirectiveIoParse({
      name: input.propName,
      alias: input.templateName === input.propName ? undefined : input.templateName,
      required: undefined, // reflectComponentType doesn't provide required info for signal inputs
      isSignal: input.isSignal || undefined,
      transform: input.transform,
    });

    addUniqueDirectiveIo(declaration, 'inputs', name, alias, required, isSignal, transform);
  }

  for (const output of mirror.outputs) {
    const { name, alias, required } = funcDirectiveIoParse({
      name: output.propName,
      alias: output.templateName === output.propName ? undefined : output.templateName,
    });

    addUniqueDirectiveIo(declaration, 'outputs', name, alias, required);
  }
};

const parsePropDecoratorsParserFactoryProp = (key: 'inputs' | 'outputs') => {
  const callback = parsePropMetadataParserFactoryProp(key);
  return (
    _: string,
    name: string,
    decorator: {
      args?: [DirectiveIo];
    },
    declaration: Declaration,
  ): void => {
    const { alias = undefined, required = undefined } =
      typeof decorator.args?.[0] === 'undefined'
        ? {}
        : typeof decorator.args[0] === 'string'
          ? { alias: decorator.args[0] }
          : decorator.args[0];
    callback(_, name, { alias, required, bindingPropertyName: alias }, declaration);
  };
};
const parsePropDecoratorsParserInput = parsePropDecoratorsParserFactoryProp('inputs');
const parsePropDecoratorsParserOutput = parsePropDecoratorsParserFactoryProp('outputs');

const parsePropDecoratorsParserFactoryQuery =
  (isViewQuery: boolean) =>
  (
    ngMetadataName: string,
    prop: string,
    decorator: {
      args: [string] | [string, any];
    },
    declaration: Declaration,
  ): void => {
    if (!declaration.queries[prop]) {
      declaration.queries[prop] = {
        isViewQuery,
        ngMetadataName,
        selector: decorator.args[0],
        ...decorator.args[1],
      };
    }
  };
const parsePropDecoratorsParserContent = parsePropDecoratorsParserFactoryQuery(false);
const parsePropDecoratorsParserView = parsePropDecoratorsParserFactoryQuery(true);

const parsePropDecoratorsParserHostBinding = (
  _: string,
  prop: string,
  decorator: {
    args?: [string] | [string, any[]];
  },
  declaration: Declaration,
): void => {
  const key = `[${decorator.args?.[0] || prop}]`;
  if (!declaration.host[key]) {
    declaration.host[key] = prop;
  }
  declaration.hostBindings.push([prop, ...(decorator.args || [])]);
};

const parsePropDecoratorsParserHostListener = (
  _: string,
  prop: string,
  decorator: {
    args?: any[];
  },
  declaration: Declaration,
): void => {
  const key = `(${decorator.args?.[0] || prop})`;
  if (!declaration.host[key]) {
    declaration.host[key] = `${prop}($event)`;
  }
  declaration.hostListeners.push([prop, ...(decorator.args || [])]);
};

const parsePropDecoratorsMap: any = {
  ContentChild: parsePropDecoratorsParserContent,
  ContentChildren: parsePropDecoratorsParserContent,
  HostBinding: parsePropDecoratorsParserHostBinding,
  HostListener: parsePropDecoratorsParserHostListener,
  Input: parsePropDecoratorsParserInput,
  Output: parsePropDecoratorsParserOutput,
  ViewChild: parsePropDecoratorsParserView,
  ViewChildren: parsePropDecoratorsParserView,
};

interface PropDecorator {
  args: unknown;
  type?: { prototype?: { ngMetadataName?: string } };
}

const parsePropDecorators = (
  def: { propDecorators?: Record<string, PropDecorator[]> },
  declaration: Declaration,
): void => {
  if (Object.prototype.hasOwnProperty.call(def, 'propDecorators') && def.propDecorators) {
    for (const prop of Object.keys(def.propDecorators)) {
      const decorators: PropDecorator[] = def.propDecorators[prop];
      for (const decorator of decorators) {
        const ngMetadataName = decorator?.type?.prototype?.ngMetadataName;
        if (!ngMetadataName) {
          continue;
        }
        parsePropDecoratorsMap[ngMetadataName]?.(ngMetadataName, prop, decorator, declaration);
      }
    }
  }
};

// A decorator replaces a different class alias on the same field. Keep matching
// aliases for the transform and signal metadata merge below.
const copyBindings = (bindings: DirectiveIo[], properties: DirectiveIo[]): DirectiveIo[] => {
  const decorated = properties.map(funcDirectiveIoParse);
  return bindings.filter(binding => {
    const { name, alias } = funcDirectiveIoParse(binding);
    const shadowed = decorated.some(prop => prop.name === name && prop.alias !== alias);
    return !shadowed;
  });
};

const appendOutputs = (target: DirectiveIo[], outputs: DirectiveIo[]): void => {
  for (const output of outputs) {
    if (findDirectiveIoIndex(target, output) === -1) {
      target.push(output);
    }
  }
};

const buildDeclaration = (def: any | undefined, declaration: Declaration): void => {
  if (def) {
    def.inputs = copyBindings(def.inputs || [], declaration.propertyBindings?.inputs ?? []);
    for (const input of declaration.inputs) {
      const parsed = funcDirectiveIoParse(input);
      const index = findDirectiveIoIndex(def.inputs, input);
      if (index === -1) {
        def.inputs.push(input);
      } else if (
        parsed.required !== undefined ||
        parsed.isSignal !== undefined ||
        parsed.transform !== undefined ||
        funcDirectiveIoParse(def.inputs[index]).transform !== undefined
      ) {
        const existing = funcDirectiveIoParse(def.inputs[index]);
        def.inputs[index] = funcDirectiveIoBuild({
          ...existing,
          required: existing.required ?? parsed.required,
          isSignal: existing.isSignal ?? parsed.isSignal,
          // Reflected bindings follow property decorator precedence, including
          // decorators that remove a transform declared in the class metadata.
          transform: parsed.transform,
        });
      }
    }

    // Reflection adds normalized aliases; keep the original annotation array
    // isolated and compare bindings semantically so formatting cannot duplicate them.
    def.outputs = copyBindings(def.outputs || [], declaration.propertyBindings?.outputs ?? []);
    appendOutputs(def.outputs, declaration.outputs);

    def.queries = {
      ...(def.queries || []),
      ...declaration.queries,
    };

    def.hostBindings = declaration.hostBindings;
    def.hostListeners = declaration.hostListeners;
    if (def.standalone === undefined) {
      def.standalone = declaration.standalone;
    }
  }
};

const reflectionCapabilities = new ReflectionCapabilities();

const inheritedBindings = (bindings: DirectiveIo[], compiled?: Record<string, unknown>): DirectiveIo[] => {
  if (!compiled) {
    return bindings;
  }
  return bindings.filter(binding => {
    const { name, alias } = funcDirectiveIoParse(binding);
    return Object.prototype.hasOwnProperty.call(compiled, alias || name);
  });
};

const parse = (def: any): any => {
  if (typeof def !== 'function' && typeof def !== 'object') {
    return {};
  }

  // A base override affects only children that Angular compiles with it.
  // The child's own definition tells us which inherited aliases still apply.
  const inheritedOverride = hasInheritedBindingOverrides(def);
  const overridden = hasBindingOverrides(def);
  if (!overridden && !inheritedOverride && Object.prototype.hasOwnProperty.call(def, '__ngMocksParsed')) {
    return def.__ngMocksDeclarations;
  }

  const parent = Object.getPrototypeOf(def);
  const parentDeclarations = parent ? parse(parent) : {};
  const declaration = createDeclarations(parentDeclarations);
  parseParameters(def, declaration);
  parseAnnotations(def, declaration);
  parseDecorators(def, declaration);
  parsePropDecorators(def, declaration);
  parsePropMetadata(def, declaration);
  const metadata = declaration.Component || declaration.Directive;
  // TestBed can override an undecorated class using its inherited annotation.
  const bindings = metadata ?? parentDeclarations.classBindings;
  if (bindings) {
    declaration.classBindings = {
      type: def,
      inputs: bindings.inputs || [],
      outputs: bindings.outputs || [],
      parent: parentDeclarations.classBindings,
    };
  }
  // Ivy applies own property decorators after the class binding arrays.
  if (metadata) {
    declaration.propertyBindings = {
      inputs: declaration.inputs.slice(),
      outputs: declaration.outputs.slice(),
    };
  }
  // Both the Ivy getter and reflectComponentType compile a JIT component.
  // Keep the decorator metadata available until Angular loads its resources.
  // Without a compiled definition, class-level bindings exist only on the annotation.
  const pendingParent =
    parentDeclarations.compiledBindings?.pending && resolveDirectiveMetadata(parentDeclarations, parent);
  const base = pendingParent || parentDeclarations;
  const pending = !!pendingParent || (!!declaration.Component && isComponentPending(def, declaration.Component));
  const compiled = inheritedOverride && !pending ? (def.ɵcmp ?? def.ɵdir) : undefined;
  declaration.inheritedBindings = {
    // A recompiled child records the effective base overrides. A pending
    // override still exposes the old child bindings, so use the parent instead.
    compiled:
      compiled && resolveTemplateOverride(def, !!declaration.Component, true)
        ? compiled
        : (parentDeclarations.compiledBindings ?? {}),
    inputs: inheritedBindings(base.inputs ?? [], compiled?.inputs),
    outputs: inheritedBindings(base.outputs ?? [], compiled?.outputs),
  };
  appendOutputs(declaration.outputs, declaration.inheritedBindings.outputs);
  const ownInputs = [...declaration.inputs, ...(metadata?.inputs ?? [])];
  const compiledInputs = parseNgDef(def, declaration, parentDeclarations.hostDirectives, pending);
  if (!pending) {
    parseReflectComponentType(def, declaration);
  }
  // Collect child metadata before inheritance, preserving the original binding
  // order so multiple aliases on one property keep their decorator precedence.
  const inputs = declaration.inputs;
  declaration.inputs = [...declaration.inheritedBindings.inputs];
  for (let position = inputs.length - 1; position >= 0; position -= 1) {
    const input = inputs[position];
    const index = findDirectiveIoIndex(declaration.inputs, input);
    if (index === -1) {
      declaration.inputs.unshift(input);
    } else if (findDirectiveIoIndex(ownInputs, input) === -1) {
      const inherited = funcDirectiveIoParse(declaration.inputs[index]);
      declaration.inputs[index] = funcDirectiveIoBuild({
        ...funcDirectiveIoParse(input),
        required: inherited.required,
      });
    } else {
      // Compiled bindings give the redeclared field precedence. Decorator-only
      // metadata keeps the field in its original position.
      const { alias, name } = funcDirectiveIoParse(input);
      if (compiledInputs && (alias || name) in compiledInputs) {
        declaration.inputs.splice(index, 1);
        declaration.inputs.unshift(input);
      } else {
        declaration.inputs[index] = input;
      }
    }
  }
  // A child can switch between Service and Injectable. Only its own provider metadata applies.
  if (declaration.Service) {
    declaration.Injectable = undefined;
  } else if (declaration.Injectable) {
    declaration.Service = undefined;
  }
  declaration.queries = { ...parentDeclarations.queries, ...declaration.queries };
  buildDeclaration(declaration.Directive, declaration);
  buildDeclaration(declaration.Component, declaration);
  buildDeclaration(declaration.Pipe, declaration);

  const ngMocksDeclarations = {
    ...parentDeclarations,
    ...declaration,
    parameters: reflectionCapabilities.parameters(def),
  };

  // Angular can already have recompiled the definition with temporary aliases.
  if (pending || overridden || inheritedOverride || !Object.isExtensible(def)) {
    return ngMocksDeclarations;
  }

  // Cache both flags together, only after the declarations are fully built.
  // Setting '__ngMocksParsed' any earlier (and leaving it set if a step above
  // throws, e.g. reflectComponentType/parameters() on an edge-case class) would
  // permanently poison this def for the rest of the run: every later call would
  // hit the early-return above and receive undefined, since
  // '__ngMocksDeclarations' was never assigned.
  coreDefineProperty(def, '__ngMocksParsed', true);
  coreDefineProperty(def, '__ngMocksDeclarations', ngMocksDeclarations);

  return ngMocksDeclarations;
};

type HostOwner = AnyType<unknown> & {
  ɵcmp?: { hostDirectives?: unknown[] };
  ɵdir?: { hostDirectives?: unknown[] };
};

export const resolveHostParents = (type: HostOwner, caller: boolean, declaration: Declaration = parse(type)) => {
  const firstParent = Object.getPrototypeOf(type);
  if (firstParent === Function.prototype) {
    return [];
  }
  // TestBed can add the first host to a base after reflection. While the owner
  // awaits compilation, Angular's host feature tells us if it inherits hosts.
  if (!declaration.hostParent) {
    const component = !!declaration.Component;
    const compiled = resolveTemplateOverride(type, component, true);
    // A previous compilation can have excluded every inherited host.
    const inherits =
      compiled && !caller
        ? inheritsHostDirectives(type.ɵcmp ?? type.ɵdir, compiled.hostDirectives)
        : resolveTemplateOverride(type, component) && supportsHostInheritance();
    if (!inherits) {
      return [];
    }
  }
  // Angular visits each ancestor when compiling the owner. An intermediate
  // directive can still have a compiled definition from before the override.
  const parents = [];
  let child = declaration;
  for (let parent = firstParent; parent && parent !== Function.prototype; parent = Object.getPrototypeOf(parent)) {
    const base: Declaration = parse(parent);
    const current = resolveTemplateOverride(parent, !!base.Component);
    const original = base.Component || base.Directive;
    const metadata: Directive | null = current === undefined ? original : current;
    const local =
      (metadata && (caller && original ? getCallerHosts(parent, original, metadata) : metadata.hostDirectives)) ?? [];
    const inherited = base.hostParent?.inheritedAnnotation;
    const hosts = inherited ? local.filter(host => inherited.indexOf(host) === -1) : local;
    if (hosts.length > 0 || child.hostParent) {
      parents.push({ type: parent, hosts, inheritedAnnotation: child.hostParent?.inheritedAnnotation });
    }
    child = base;
  }
  return parents;
};

// Reflection keeps every alias. Angular takes the last entry per field in
// each class array before merging the public names of inherited bindings.
const activeBindings = (
  bindings: DirectiveIo[],
  listed: DirectiveIo[],
  inherited: DirectiveIo[] = [],
): DirectiveIo[] => {
  if (listed.length < 2) {
    return bindings;
  }
  const fields = new Map<string, string | undefined>();
  for (const binding of listed) {
    const { name, alias } = funcDirectiveIoParse(binding);
    fields.set(name, alias);
  }
  if (fields.size === listed.length) {
    return bindings;
  }
  return bindings.filter(binding => {
    const { name, alias } = funcDirectiveIoParse(binding);
    // A decorator or compiled ancestor can still register an earlier name.
    return fields.get(name) === alias || findDirectiveIoIndex(inherited, binding) !== -1;
  });
};

const resolveBindings = (declaration: Declaration, metadata: DirectiveIo[], key: 'inputs' | 'outputs') => {
  const listed = declaration.classBindings[key];
  const compiled = declaration.compiledBindings[key];
  const active = activeBindings(metadata, listed, declaration[key]);
  // An unresolved Ivy definition already uses field order, even before Angular fills the binding map.
  return compiled
    ? orderBindings(active, compiled)
    : orderBindings(active, declaration.compiledBindings.pending ? {} : undefined, listed, declaration[key]);
};

export const resolveDirectiveMetadata = (declaration: Declaration, type: Type<unknown>) => {
  const metadata = declaration.Component || declaration.Directive;
  if (!metadata) {
    return metadata;
  }

  const inputs = resolveBindings(declaration, metadata.inputs, 'inputs');
  const outputs = resolveBindings(declaration, metadata.outputs, 'outputs');
  if (!hasBindingOverrides(type)) {
    return inputs === metadata.inputs && outputs === metadata.outputs ? metadata : { ...metadata, inputs, outputs };
  }
  const result = { ...metadata, inputs, outputs };
  const override = resolveTemplateOverride(type, !!declaration.Component);
  result.selector = override ? override.selector : resolveQueuedValue(type, 'selector', metadata.selector);
  result.exportAs = override ? override.exportAs : resolveQueuedValue(type, 'exportAs', metadata.exportAs);
  if (override) {
    // TestBed adds inherited hosts when it recompiles a kept declaration.
    result.hostDirectives = override.hostDirectives;
  }
  for (const key of ['inputs', 'outputs'] as const) {
    // View Engine merges property decorators before applying the queued overrides.
    if (!override) {
      const queued = resolveQueuedBindings(type, key, metadata[key]);
      result[key] = orderBindings(queued, undefined, queued);
      continue;
    }
    const original: DirectiveIo[] = declaration.classBindings[key];
    const current: DirectiveIo[] = override[key] ?? [];
    const overrides = getBindingOverrides(type, key);
    if (current !== original || overrides.length > 0) {
      const properties: DirectiveIo[] = declaration.propertyBindings[key];
      const decorated = properties.map(prop => funcDirectiveIoParse(prop).name);
      const active = activeBindings(current, current);
      const inherited = declaration.inheritedBindings.compiled[key];
      const base: DirectiveIo[] = declaration.inheritedBindings[key];
      // The last compilation can still expose a previous set or add.
      const listed = [...original, ...overrides];
      const bindings = active.filter(binding => decorated.indexOf(funcDirectiveIoParse(binding).name) === -1);
      for (const binding of metadata[key]) {
        if (findDirectiveIoIndex(properties, binding) !== -1) {
          bindings.push(binding);
          continue;
        }
        if (findDirectiveIoIndex(active, binding) !== -1) {
          continue;
        }
        const index = findDirectiveIoIndex(base, binding);
        const { name, alias } = funcDirectiveIoParse(binding);
        if (findDirectiveIoIndex(listed, binding) === -1) {
          bindings.push(binding);
        } else if (index !== -1) {
          // A pending override still exposes the child's previous transform.
          bindings.push(inherited === declaration.compiledBindings[key] ? binding : base[index]);
        } else if (getCompiledField(inherited, alias || name) === name) {
          // A recompiled base can supply a field missing from the original metadata.
          bindings.push(binding);
        }
      }
      result[key] = orderBindings(bindings, inherited ?? declaration.compiledBindings[key], current, properties);
    }
  }

  return result;
};

export default ((): ((def: any) => Declaration) => parse)();
