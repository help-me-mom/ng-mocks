import { DebugNode } from '@angular/core';

import coreForm from '../../common/core.form';
import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import { DirectiveIo, DirectiveIoParsed } from '../../common/core.types';
import { findBinding } from '../../common/func.directive-io-parse';
import funcIsMock from '../../common/func.is-mock';
import { isNgDef } from '../../common/func.is-ng-def';
import funcGetFromNode from '../func.get-from-node';
import { getDirectiveTokens, getIvyBindings, getIvyDirectives } from '../func.parse-provider-tokens-directives';

import { hasBoundFormField } from './func.has-native-form-field';

interface ModelControl {
  change: (value: any) => void;
  touch?: () => void;
}

const resolveOutput = (instance: any, declared?: DirectiveIoParsed): ((value?: any) => void) | undefined => {
  if (!declared) {
    return undefined;
  }

  // Mock model inputs remain signals, with their emitters stored separately.
  const mockOutputs: DirectiveIo[] | undefined = funcIsMock(instance) ? instance.__ngMocksConfig.outputs : undefined;
  const configured = findBinding(mockOutputs, declared.alias || declared.name);
  const output = instance[configured ? configured.name : declared.name];
  for (const key of ['emit', 'set']) {
    const handler = output?.[key];
    if (typeof handler === 'function') {
      return value => Function.prototype.call.call(handler, output, value);
    }
  }

  return undefined;
};

// A selected control can expose its model and touch on different members of its own host group.
// Without a selected index, each declaration remains an independent candidate.
const controlGroups = (directives: ReturnType<typeof getIvyDirectives>, tokens: unknown[]): number[][] => {
  const node = directives?.node;
  if (!node?.directiveToIndex || node.customControlIndex === undefined || node.customControlIndex < 0) {
    return tokens.map((_, index) => [index]);
  }
  const owner = node.customControlIndex - node.directiveStart;
  const group = [owner];
  const range = node.directiveToIndex.get(tokens[owner]);
  if (Array.isArray(range)) {
    for (let index = range[1]; index <= range[2]; index += 1) {
      group.push(index - node.directiveStart);
    }
  }
  return [group];
};

export const getControlDirectives = (el: DebugNode) => {
  const directives = getIvyDirectives(el);
  const tokens = getDirectiveTokens(el);
  const getInstance = (index: number) => {
    const token = tokens[index];
    if (!isNgDef(token, 'c') && !isNgDef(token, 'd')) {
      return undefined;
    }
    // The local injector can also provide an unrelated instance for the control's token.
    return directives
      ? directives.instance(directives.node.directiveStart + index)
      : funcGetFromNode<Record<string, unknown>>([], el, token)[0];
  };
  const getDeclaration = (index: number) => directives?.declaration(directives.node.directiveStart + index);
  return { groups: () => controlGroups(directives, tokens), tokens, getInstance, getDeclaration };
};

export default (el: DebugNode): ModelControl | undefined => {
  if (
    !coreForm ||
    el.providerTokens.indexOf(coreForm.NgControl) === -1 ||
    // A bound FormField provides its own NgControl. Comparing it with the parent would create an unrelated control.
    (!hasBoundFormField(el) && !funcGetFromNode([], el, coreForm.NgControl)[0])
  ) {
    return undefined;
  }

  const { groups, getInstance, getDeclaration } = getControlDirectives(el);
  const read = (index: number) => {
    const instance = getInstance(index);
    if (!instance) {
      return undefined;
    }
    let meta: ReturnType<typeof coreReflectDirectiveResolve>;
    try {
      meta = coreReflectDirectiveResolve(getDeclaration(index) ?? instance.constructor);
    } catch {
      return undefined;
    }

    const binding = (attr: 'inputs' | 'outputs', name: string) => {
      const entries = getIvyBindings(el, attr, name);
      if (!entries || entries.direct.indexOf(entries.start + index) !== -1) {
        return findBinding(meta[attr], name);
      }
      // Private hosts can precede the owner. Angular lists exposed hosts as index/name pairs.
      const position = entries.host.indexOf(entries.start + index);
      return position === -1 ? undefined : findBinding(meta[attr], String(entries.host[position + 1]));
    };
    const output = (name: string) => resolveOutput(instance, binding('outputs', name));
    const model = (name: string) => {
      const input = binding('inputs', name);
      return input && (!input.isSignal || typeof instance[input.name] === 'function')
        ? output(`${name}Change`)
        : undefined;
    };
    return { model, output };
  };

  for (const group of groups()) {
    const members = group.map(read).filter(member => member !== undefined);
    const [owner, ...hosts] = members;
    const first = (key: 'model' | 'output', name: string) => {
      for (const member of key === 'model' ? hosts : members) {
        const handler = member[key](name);
        if (handler) {
          return handler;
        }
      }
      return undefined;
    };

    // Angular tries the owner's model before exposed hosts. Each pair belongs to one declaration.
    const change =
      owner?.model('value') ?? owner?.model('checked') ?? first('model', 'value') ?? first('model', 'checked');
    if (change) {
      const touch = first('output', 'touch');
      const touchedChange = touch ? undefined : first('output', 'touchedChange');

      return {
        change,
        touch: touch ? () => touch() : touchedChange ? () => touchedChange(true) : undefined,
      };
    }
  }

  return undefined;
};
