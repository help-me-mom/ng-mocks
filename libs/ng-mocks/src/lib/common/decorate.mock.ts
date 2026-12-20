import coreDefineProperty from './core.define-property';
import { AnyType } from './core.types';
import funcGetName from './func.get-name';
import { ngMocksMockConfig } from './mock';

export default (
  mock: AnyType<any>,
  source: AnyType<any>,
  configInput: ngMocksMockConfig & { stub?: object } = {},
): void => {
  coreDefineProperty(mock, 'mockOf', source);
  coreDefineProperty(mock, 'nameConstructor', funcGetName(mock));
  coreDefineProperty(mock, 'name', `MockOf${funcGetName(source)}`, true);
  coreDefineProperty(mock.prototype, '__ngMocksConfig', configInput);
};
