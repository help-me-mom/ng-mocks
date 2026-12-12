import { isNgDef } from '../../common/func.is-ng-def';

export const defaultMock = {};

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
  if (isNgDef(def, 'p') && typeof a1 === 'function' && a1 !== def && !isNgDef(a1, 'p')) {
    mock = {
      transform: a1,
    };
    config = a2;
  } else if (isNgDef(def, 'i') || !isNgDef(def)) {
    config = a2;
  }
  mock = mock === config ? defaultMock : mock;

  return {
    config,
    mock,
  };
};
