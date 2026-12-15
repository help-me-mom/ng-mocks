import { DirectiveIoParsed } from '../common/core.types';
import { findBinding } from '../common/func.directive-io-parse';
import funcGetType from '../common/func.get-type';
import funcIsMock from '../common/func.is-mock';
import { MockedDebugElement } from '../mock-render/types';

import mockHelperFind from './find/mock-helper.find';
import funcGetLastFixture from './func.get-last-fixture';
import funcParseProviderTokensDirectives, {
  getDirectiveTokens,
  getIvyBindings,
} from './func.parse-provider-tokens-directives';
import mockHelperGet from './mock-helper.get';

const defaultNotFoundValue = {}; // simulating Symbol

const parseArgs = (args: any[]): [MockedDebugElement | null | undefined, string, any] => [
  args[0],
  args[1],
  args.length === 3 ? args[2] : defaultNotFoundValue,
];

const resolveAttributes = (
  token: unknown,
  attr: 'inputs' | 'outputs',
  selector: string,
  direct = true,
): Array<{ token: unknown; parsed: DirectiveIoParsed }> => {
  const meta = funcParseProviderTokensDirectives(token);
  const parsed = direct && findBinding(meta?.[attr], selector);
  const bindings = parsed ? [{ token, parsed }] : [];

  for (const host of meta?.hostDirectives || []) {
    if (typeof host === 'object') {
      const exposed = findBinding(host[attr], selector);
      if (exposed) {
        // A real host and its mock can expose different aliases on the same node.
        bindings.push(...resolveAttributes(funcGetType(host), attr, exposed.name));
      }
    }
  }

  return bindings;
};

const detectAttribute = (el: MockedDebugElement | null | undefined, attr: 'inputs' | 'outputs', sel: string) => {
  const directives = getDirectiveTokens(el);
  const entries = getIvyBindings(el, attr, sel);
  // A host directive can precede its owner and have a private binding with the same name.
  for (let index = 0; index < directives.length; index += 1) {
    const token = directives[index];
    const direct = !entries || entries.direct.indexOf(entries.start + index) !== -1;
    for (const binding of resolveAttributes(token, attr, sel, direct)) {
      // A provider for the same token can hide the instance that received the binding.
      let bound;
      if (entries) {
        const target = entries.start + directives.indexOf(binding.token);
        if (entries.host.indexOf(target) === -1 && entries.direct.indexOf(target) === -1) {
          continue;
        }
        bound = entries.instance(target);
      }
      const instance = bound ?? mockHelperGet(el, binding.token);
      const { parsed } = binding;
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
