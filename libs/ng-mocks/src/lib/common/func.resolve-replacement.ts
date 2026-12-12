import { AnyType } from './core.types';
import funcExtractForwardRef from './func.extract-forward-ref';
import { getNgType } from './func.get-ng-type';

export default (from: AnyType<unknown>, to: AnyType<unknown>, hint = '') => {
  const source = funcExtractForwardRef(from);
  const destination = funcExtractForwardRef(to);
  const type = getNgType(source);
  if (!type || type === 'Injectable' || type !== getNgType(destination)) {
    throw new Error(
      `Cannot replace the declaration, both have to be a Module, a Component, a Directive or a Pipe${hint}`,
    );
  }

  return { source, destination };
};
