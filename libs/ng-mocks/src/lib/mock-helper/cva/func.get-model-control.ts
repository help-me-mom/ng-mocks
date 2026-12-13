import { DebugNode } from '@angular/core';

import coreForm from '../../common/core.form';
import coreReflectDirectiveResolve from '../../common/core.reflect.directive-resolve';
import { DirectiveIo } from '../../common/core.types';
import { findBinding } from '../../common/func.directive-io-parse';
import funcIsMock from '../../common/func.is-mock';
import { isNgDef } from '../../common/func.is-ng-def';
import funcGetFromNode from '../func.get-from-node';
import { getDirectiveTokens } from '../func.parse-provider-tokens-directives';

import { hasBoundFormField } from './func.has-native-form-field';

interface ModelControl {
  change: (value: any) => void;
  touch?: () => void;
}

const resolveOutput = (
  instance: any,
  outputs: DirectiveIo[],
  publicName: string,
): ((value?: any) => void) | undefined => {
  const declared = findBinding(outputs, publicName);
  if (!declared) {
    return undefined;
  }

  // Mock model inputs remain signals, with their emitters stored separately.
  const mockOutputs: DirectiveIo[] | undefined = funcIsMock(instance) ? instance.__ngMocksConfig.outputs : undefined;
  const configured = findBinding(mockOutputs, publicName);
  const output = instance[configured ? configured.name : declared.name];
  for (const key of ['emit', 'set']) {
    const handler = output?.[key];
    if (typeof handler === 'function') {
      return value => Function.prototype.call.call(handler, output, value);
    }
  }

  return undefined;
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

  for (const token of getDirectiveTokens(el)) {
    if (!isNgDef(token, 'c') && !isNgDef(token, 'd')) {
      continue;
    }
    const instance = funcGetFromNode<any>([], el, token)[0];
    if (!instance) {
      continue;
    }
    let meta: ReturnType<typeof coreReflectDirectiveResolve>;
    try {
      meta = coreReflectDirectiveResolve(instance.constructor);
    } catch {
      continue;
    }

    const outputs = meta.outputs!;
    // Angular accepts classic input/output pairs and prefers value over checked.
    for (const name of ['value', 'checked']) {
      const input = findBinding(meta.inputs!, name);
      if (!input || (input.isSignal && typeof instance[input.name] !== 'function')) {
        continue;
      }

      const change = resolveOutput(instance, outputs, `${name}Change`);
      if (!change) {
        continue;
      }

      const touch = resolveOutput(instance, outputs, 'touch');
      const touchedChange = touch ? undefined : resolveOutput(instance, outputs, 'touchedChange');

      return {
        change,
        touch: touch ? () => touch() : touchedChange ? () => touchedChange(true) : undefined,
      };
    }
  }

  return undefined;
};
