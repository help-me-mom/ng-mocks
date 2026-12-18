import { ɵɵdefineDirective } from '@angular/core';

import collectDeclarations from '../resolve/collect-declarations';

import { getNgType } from './func.get-ng-type';
import { getComponentAnnotation } from './func.reflect-component-type';

/**
 * Checks whether a class has been decorated with the standalone flag.
 */
export function isStandalone(declaration: any): boolean {
  if (typeof declaration !== 'function') {
    return false;
  }

  const annotation = getComponentAnnotation(declaration);
  if (annotation) {
    // Angular applies the same default to directives and components. The
    // directive definition needs no template and never reads the component getter.
    return annotation.standalone ?? ɵɵdefineDirective({ type: declaration }).standalone === true;
  }

  const type = getNgType(declaration);
  if (type === 'Injectable' || type === 'NgModule') {
    return false;
  }

  const metadata = collectDeclarations(declaration);

  return (type ? metadata[type] : metadata).standalone === true;
}
