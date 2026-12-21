import { getNgType } from '../../common/func.get-ng-type';
import { isNgDef } from '../../common/func.is-ng-def';
import helperExtractPropertyDescriptor from '../../mock-service/helper.extract-property-descriptor';
import { configFlags } from '../config';

export const defaultMock = {};

const declarationFlags = [...configFlags, 'render'];

// An injectable declaration also accepts a partial stub. Never evaluate its getters to infer options.
const isDeclarationConfig = (value: object, keepGetters: boolean): boolean => {
  for (const key of declarationFlags) {
    const descriptor = helperExtractPropertyDescriptor(value, key);
    if (keepGetters && descriptor?.get) {
      return true;
    }
    if (!descriptor || !('value' in descriptor)) {
      continue;
    }
    const flag = descriptor.value;
    if (flag === undefined || typeof flag === 'boolean' || (key === 'render' && typeof flag === 'object')) {
      return true;
    }
  }
  return false;
};

export default (
  def: any,
  a1: any,
  a2: any,
): {
  config: any;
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
    if (pipeStub || ((declaration || injectable) && !isDeclarationConfig(config, !injectable))) {
      config = a2;
    }
  }
  mock = mock === config ? defaultMock : mock;

  return {
    config,
    mock,
  };
};
