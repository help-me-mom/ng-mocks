import { isNgDef } from '../../common/func.is-ng-def';

export default (value: unknown): boolean =>
  typeof value === 'string' || typeof value === 'function' || isNgDef(value, 't');
