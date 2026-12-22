import { ownKeys } from '../../common/core.helpers';
import { getNgType } from '../../common/func.get-ng-type';
import { isNgDef } from '../../common/func.is-ng-def';
import { getStubKeys } from '../../mock-helper/mock-helper.stub';
import isObjectPrototype from '../../mock-service/check.is-object-prototype';
import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';
import { configFlags } from '../config';

export const defaultMock = {};

const declarationFlags = [...configFlags, 'render'];

const isRecord = (value: object) => {
  const prototype = Object.getPrototypeOf(value);
  return !prototype || isObjectPrototype(prototype);
};

// A partial can mix an input called export with ordinary methods or fields.
// Class-based options may keep unrelated state for their inherited getters.
const hasStubMembers = (value: object, prototype?: object) => {
  const plain = isRecord(value);
  for (const key of plain ? ownKeys(value) : getStubKeys(value)) {
    if (typeof key === 'string' && declarationFlags.indexOf(key) !== -1) {
      continue;
    }
    if (plain || !prototype || helperExtractPropertyDescriptor(prototype, key)) {
      return true;
    }
  }
  return false;
};

// An injectable declaration also accepts a partial stub. Never evaluate its getters to infer options.
const isDeclarationConfig = (value: object, keepGetters: boolean, prototype: object): boolean => {
  let configured = false;
  let getter = false;
  for (const key of declarationFlags) {
    const descriptor = helperExtractPropertyDescriptor(value, key);
    if (keepGetters && descriptor?.get) {
      configured = true;
      getter = true;
      continue;
    }
    if (!descriptor || !('value' in descriptor)) {
      continue;
    }
    const flag = descriptor.value;
    if (flag !== undefined && typeof flag !== 'boolean' && !(key === 'render' && typeof flag === 'object')) {
      return false;
    }
    configured = true;
  }
  return configured && !hasStubMembers(value, getter ? prototype : undefined);
};

const isEmptyRecord = (value: object) => isRecord(value) && ownKeys(value).length === 0;

export default (
  def: any,
  a1: any,
  a2: any,
): {
  config: any;
  pending?: boolean;
  mock: any;
} => {
  if (typeof def === 'string' || isNgDef(def, 't')) {
    return { config: a2, mock: def === a1 ? defaultMock : a1 };
  }
  let mock: any = def === a1 || a1 === undefined ? defaultMock : a1;
  let config: any = a2 ?? (a1 !== defaultMock && typeof a1 === 'object' ? a1 : undefined);
  const type = getNgType(def);
  if (!type || type === 'Injectable') {
    config = a2;
  } else if (config && config === a1) {
    // A pipe stub can supply transform as a method or a lazy getter.
    const pipeStub = type === 'Pipe' && 'transform' in config;
    const injectable = isNgDef(def, 'i');
    const declaration = type === 'Pipe' || type === 'Component' || type === 'Directive';
    if (pipeStub || ((declaration || injectable) && !isDeclarationConfig(config, !injectable, def.prototype))) {
      // An empty record resets earlier options. Its first key can still identify a partial stub.
      if (declaration && isEmptyRecord(config)) {
        return { config, mock: defaultMock, pending: true };
      }
      config = a2;
    }
  }
  mock = mock === config ? defaultMock : mock;

  return {
    config,
    mock,
  };
};
