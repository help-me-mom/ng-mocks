import { AnyDeclaration, AnyType } from '../common/core.types';

export default (provide: AnyDeclaration<unknown>, useExisting: AnyType<unknown>) => ({
  provide,
  useExisting,
});
