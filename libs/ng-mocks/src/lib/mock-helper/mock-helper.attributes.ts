import coreDefineProperty from '../common/core.define-property';
import { DirectiveIoParsed } from '../common/core.types';
import { findBinding } from '../common/func.directive-io-parse';
import { getGlobalState } from '../common/ng-mocks-universe';
import { MockedDebugElement } from '../mock-render/types';
import helperCreateClone from '../mock-service/helper.create-clone';

import mockHelperFind from './find/mock-helper.find';
import funcGetLastFixture from './func.get-last-fixture';
import funcParseProviderTokensDirectives, {
  getDirectiveTokens,
  getIvyBindings,
  getIvyBindingTargets,
} from './func.parse-provider-tokens-directives';
import mockHelperGet from './mock-helper.get';

const defaultNotFoundValue = {}; // simulating Symbol

const parseArgs = (args: any[]): [MockedDebugElement | null | undefined, string, any] => [
  args[0],
  args[1],
  args.length === 3 ? args[2] : defaultNotFoundValue,
];

const resolveAttributes = (
  el: MockedDebugElement | null | undefined,
  attr: 'inputs' | 'outputs',
  selector: string,
  entries: ReturnType<typeof getIvyBindings>,
) => {
  const directives = getDirectiveTokens(el);
  const targets = entries ? getIvyBindingTargets(entries, selector) : [];
  if (!entries) {
    for (let index = 0; index < directives.length; index += 1) {
      targets.push({ index, name: selector, privateName: false });
    }
  }
  const direct: Array<{ index: number; token: unknown; parsed: DirectiveIoParsed }> = [];
  const hosts: typeof direct = [];
  for (const { index, name, privateName } of targets) {
    // Angular has already resolved host forward references and selected the attached directive.
    const token = directives[index - (entries?.start ?? 0)];
    const parsed = findBinding(funcParseProviderTokensDirectives(token)?.[attr], name, privateName);
    if (parsed) {
      // Older tuples mix renamed host bindings with the owner's own bindings.
      const bindings = privateName && (parsed.alias || parsed.name) !== selector ? hosts : direct;
      bindings.push({ index, token, parsed });
    }
  }

  return [...direct, ...hosts];
};

// Expose emit without adding properties to the original signal or subject.
const outputEmitters = getGlobalState('output:emitters', () => new WeakMap<object, object>());
const asOutput = (value: any) => {
  if (typeof value?.subscribe !== 'function' || value.emit) {
    return value;
  }
  let emitter = outputEmitters.get(value);
  if (!emitter) {
    if (typeof value === 'function' && typeof value.set === 'function') {
      emitter = helperCreateClone(value);
      coreDefineProperty(emitter, 'emit', value.set);
    } else if (typeof value.next === 'function') {
      emitter = Object.create(value);
      // RxJS keeps observer lists and completion state on the receiver.
      for (const key of ['next', 'subscribe', 'complete', 'error', 'unsubscribe']) {
        if (typeof value[key] === 'function') {
          coreDefineProperty(emitter, key, value[key].bind(value));
        }
      }
      coreDefineProperty(emitter, 'emit', value.next.bind(value));
    } else {
      return value;
    }
    outputEmitters.set(value, emitter!);
  }
  return emitter;
};

const detectAttribute = (el: MockedDebugElement | null | undefined, attr: 'inputs' | 'outputs', sel: string) => {
  const entries = getIvyBindings(el, attr, sel);
  for (const { index, token, parsed } of resolveAttributes(el, attr, sel, entries)) {
    // A provider for the same token can hide the instance that received the binding.
    const instance = entries?.instance(index) ?? mockHelperGet(el, token);
    try {
      const value = instance[parsed.name];

      if (attr === 'outputs') {
        return asOutput(value);
      }
      return parsed.isSignal && typeof value === 'function' ? value() : value;
    } catch {
      // Another directive can expose the same alias when a getter or required signal throws.
    }
  }

  throw new Error('Not found');
};

export default (label: string, attr: 'inputs' | 'outputs', ...args: any[]) => {
  const [el, sel, notFoundValue] = parseArgs(args);

  try {
    return detectAttribute(mockHelperFind(funcGetLastFixture(), el, undefined), attr, sel);
  } catch {
    // nothing to do
  }
  if (notFoundValue !== defaultNotFoundValue) {
    return notFoundValue;
  }
  throw new Error(`Cannot find ${sel} ${label} via ngMocks.${label}`);
};
