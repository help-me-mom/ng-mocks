import { isReference } from '../common/core.helpers';
import funcIsMock, { callableMocks } from '../common/func.is-mock';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { getBindingKey, wrapperFields } from '../mock-render/func.binding';
import { cloneWithDescriptors } from '../mock-service/helper.create-clone';
import helperExtractMethodsFromPrototype from '../mock-service/helper.extract-methods-from-prototype';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import { copyStub, stubMember, writeBinding } from '../mock-service/helper.mock';
import { getGeneratedAccessor } from '../mock-service/helper.mock-accessor';
import { observeStubPlan } from '../mock-service/helper.spy-changed';
import { getSpyCache, trackFactoryMock } from '../mock-service/spy-cache';
import { MockedFunction } from '../mock-service/types';

export const getStubKeys = (source: object) => {
  const properties: Array<string | symbol> = [];
  const methods = helperExtractMethodsFromPrototype(source, properties, wrapperFields);
  return [...methods, ...properties];
};

// Only generated getters hold a copied value. User-defined getters must stay lazy.
export const getStubDescriptors = (source: object) =>
  new Map(
    getStubKeys(source).map(key => {
      const def = helperExtractPropertyDescriptor(source, key);
      const getter = def && getGeneratedAccessor(def.get);
      return [key, getter ? { ...def, current: getter.value } : def] as const;
    }),
  );

export const applyStubOverrides = (
  instance: object,
  source: object,
  skipProps: ReadonlyArray<string | symbol>,
): void => {
  if (!instance || source === instance) {
    return;
  }
  for (const key of getStubKeys(source)) {
    const desc =
      key !== '__zone_symbol__unconfigurables' && skipProps.indexOf(key) === -1
        ? helperExtractPropertyDescriptor(source, key)
        : undefined;
    if (
      desc &&
      Object.prototype.hasOwnProperty.call(desc, 'value') &&
      (desc.value === undefined || writeBinding(instance, key, desc.value))
    ) {
      continue;
    }
    copyStub(source, instance, key, desc);
  }
};

const mockHelperStub = <T = MockedFunction>(
  instance: any,
  override: any,
  style?: 'get' | 'set',
  track = getSpyCache()?.resolving,
): T => {
  if (typeof override === 'string' || typeof override === 'symbol' || typeof override === 'number') {
    const stub = stubMember<T>(instance, getBindingKey(override), style);
    observeStubPlan(stub);
    trackFactoryMock(stub, instance);
    return stub;
  }

  // Each copied partial can change independently before a cached injector is reused.
  if (track && override !== instance && isReference(override)) {
    ngMocksUniverse.global
      .get('builder:config')
      ?.partials?.push({ source: override, properties: getStubDescriptors(override) });
  }

  // if someone is giving us a function, then we should swap instance and overrides.
  // so in the end the function can be called, but it also has all desired properties.
  let correctInstance = instance;
  let applyOverrides = override;
  const skipProps: Array<string | symbol> = [];
  if (typeof override === 'function') {
    correctInstance = cloneWithDescriptors(override, copyStub.bind(undefined, override));
    const source = typeof instance === 'function' ? callableMocks.get(instance) : instance;
    if (funcIsMock(source)) {
      callableMocks.set(correctInstance, source);
    }
    applyOverrides = instance;
    skipProps.push(...Object.getOwnPropertyNames(correctInstance), ...Object.getOwnPropertySymbols(correctInstance));
  }

  applyStubOverrides(correctInstance, applyOverrides, skipProps);
  return correctInstance;
};

export const applyPartialMock = (instance: unknown, overrides: unknown) =>
  mockHelperStub(instance, overrides, undefined, true);

export default mockHelperStub;
