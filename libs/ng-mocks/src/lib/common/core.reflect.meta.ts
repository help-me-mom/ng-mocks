import collectDeclarations from '../resolve/collect-declarations';

import coreReflectDirectiveResolve from './core.reflect.directive-resolve';
import coreReflectModuleResolve from './core.reflect.module-resolve';
import { getNgType } from './func.get-ng-type';
import { hasBindingOverrides } from './ng-mocks-template-overrides';

export default (value: any): any => {
  const type = typeof value === 'function' && getNgType(value);
  if (type === 'Component' || type === 'Directive') {
    // Dependency discovery needs host directives but can skip ordering inputs and outputs.
    // A queued TestBed override can change the hosts.
    if (hasBindingOverrides(value)) {
      return coreReflectDirectiveResolve(value);
    }
    const declaration = collectDeclarations(value);
    return declaration.Component || declaration.Directive;
  }
  if (type === 'NgModule') {
    return coreReflectModuleResolve(value);
  }

  return undefined;
};
