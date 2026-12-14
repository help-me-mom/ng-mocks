import ngMocksUniverse from '../common/ng-mocks-universe';
import helperExtractMethodsFromPrototype from '../mock-service/helper.extract-methods-from-prototype';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import { rememberStub, stubMember } from '../mock-service/helper.mock';
import helperMockService from '../mock-service/helper.mock-service';
import { MockedFunction } from '../mock-service/types';

const getStubKeys = (source: object) => {
  const properties: Array<string | symbol> = [];
  const methods = helperExtractMethodsFromPrototype(source, properties);
  return [...methods, ...properties];
};

// Use the same keys as stub without evaluating accessors on the partial mock.
export const getStubDescriptors = (source: object) =>
  new Map(getStubKeys(source).map(key => [key, helperExtractPropertyDescriptor(source, key)] as const));

const mockHelperStub = <T = MockedFunction>(instance: any, override: any, style?: 'get' | 'set'): T => {
  if (typeof override === 'string' || typeof override === 'symbol' || typeof override === 'number') {
    return stubMember(instance, typeof override === 'number' ? String(override) : override, style);
  }

  // if someone is giving us a function, then we should swap instance and overrides.
  // so in the end the function can be called, but it also has all desired properties.
  let correctInstance = instance;
  let applyOverrides = override;
  const skipProps: Array<string | symbol> = ['__zone_symbol__unconfigurables'];
  if (typeof override === 'function') {
    correctInstance = helperMockService.createClone(override);
    applyOverrides = instance;
    skipProps.push(...Object.getOwnPropertyNames(correctInstance), ...Object.getOwnPropertySymbols(correctInstance));
  }

  for (const key of getStubKeys(applyOverrides)) {
    const desc = skipProps.indexOf(key) === -1 ? helperExtractPropertyDescriptor(applyOverrides, key) : undefined;
    if (desc && Object.prototype.hasOwnProperty.call(desc, 'value') && desc.value === undefined) {
      continue;
    }
    if (desc && helperMockService.definePropertyDescriptor(correctInstance, key, desc)) {
      rememberStub(correctInstance, key, desc);
    }
  }

  return correctInstance;
};

// Each copied partial can change independently before a cached injector is reused.
export const applyPartialMock = (instance: unknown, overrides: unknown) => {
  const partials = ngMocksUniverse.global.get('builder:config')?.partials;
  if (partials && overrides !== instance && overrides && typeof overrides === 'object') {
    partials.push({ source: overrides, properties: getStubDescriptors(overrides) });
  }

  return mockHelperStub(instance, overrides);
};

export default mockHelperStub;
