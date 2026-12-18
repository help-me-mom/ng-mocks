import { DirectiveIoParsed } from '../common/core.types';
import { findBinding } from '../common/func.directive-io-parse';
import funcIsMock from '../common/func.is-mock';
import { MockedDebugElement } from '../mock-render/types';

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

const detectAttribute = (el: MockedDebugElement | null | undefined, attr: 'inputs' | 'outputs', sel: string) => {
  const entries = getIvyBindings(el, attr, sel);
  for (const { index, token, parsed } of resolveAttributes(el, attr, sel, entries)) {
    // A provider for the same token can hide the instance that received the binding.
    const instance = entries?.instance(index) ?? mockHelperGet(el, token);
    // Mock models keep their emitters separate from the original signal property.
    const output =
      attr === 'outputs' && funcIsMock(instance)
        ? findBinding(instance.__ngMocksConfig.outputs, parsed.alias || parsed.name)
        : undefined;
    try {
      const value = instance[output?.name ?? parsed.name];

      return attr === 'inputs' && parsed.isSignal && typeof value === 'function' ? value() : value;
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
