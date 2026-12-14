import { DirectiveIoParsed } from '../common/core.types';
import { findBinding } from '../common/func.directive-io-parse';
import { getSourceOfMock } from '../common/func.get-source-of-mock';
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

const resolveAttribute = (
  directives: unknown[],
  token: unknown,
  attr: 'inputs' | 'outputs',
  selector: string,
  direct = true,
): { token: unknown; parsed: DirectiveIoParsed } | undefined => {
  const meta = funcParseProviderTokensDirectives(token);
  const parsed = direct && findBinding(meta?.[attr], selector);
  if (parsed) {
    return { token, parsed };
  }

  for (const host of meta?.hostDirectives || []) {
    if (typeof host === 'object') {
      const exposed = findBinding(host[attr], selector);
      if (exposed) {
        // An override can remove the host while keeping a provider for its token.
        const source = getSourceOfMock(funcGetType(host));
        for (const candidate of directives) {
          if (getSourceOfMock(funcGetType(candidate)) === source) {
            return resolveAttribute(directives, candidate, attr, exposed.name);
          }
        }
      }
    }
  }

  return undefined;
};

const detectAttribute = (el: MockedDebugElement | null | undefined, attr: 'inputs' | 'outputs', sel: string) => {
  const directives = getDirectiveTokens(el);
  const entries = getIvyBindings(el, attr, sel);
  // A host directive can precede its owner and have a private binding with the same name.
  for (let index = 0; index < directives.length; index += 1) {
    const token = directives[index];
    const direct = !entries || entries.direct.indexOf(entries.start + index) !== -1;
    const binding = resolveAttribute(directives, token, attr, sel, direct);
    if (!binding) {
      continue;
    }
    // Angular can omit the host registration when the directive also matches directly.
    if (entries && binding.token !== token) {
      const target = entries.start + directives.indexOf(binding.token);
      if (entries.host.indexOf(target) === -1 && entries.direct.indexOf(target) === -1) {
        continue;
      }
    }

    const instance = mockHelperGet(el, binding.token);
    const { parsed } = binding;
    // Mock models keep their emitters separate from the original signal property.
    const output =
      attr === 'outputs' && funcIsMock(instance)
        ? findBinding(instance.__ngMocksConfig.outputs, parsed.alias || parsed.name)
        : undefined;
    const value = instance[output?.name ?? parsed.name];

    return attr === 'inputs' && parsed.isSignal && typeof value === 'function' ? value() : value;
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
