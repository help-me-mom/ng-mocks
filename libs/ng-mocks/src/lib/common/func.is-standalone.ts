import { Component, ɵReflectionCapabilities as ReflectionCapabilities, ɵɵdefineDirective } from '@angular/core';

import collectDeclarations from '../resolve/collect-declarations';

import { getNgType } from './func.get-ng-type';

const reflection = new ReflectionCapabilities();

/**
 * Checks whether a class has been decorated with the standalone flag.
 */
export function isStandalone(declaration: any): boolean {
  if (typeof declaration !== 'function') {
    return false;
  }

  // Reading a JIT component definition can compile a still-pending external template.
  if (Object.getOwnPropertyDescriptor(declaration, 'ɵcmp')?.get) {
    for (const annotation of reflection.annotations(declaration).reverse()) {
      if (annotation instanceof Component) {
        // Angular applies the same default to directives and components. The
        // directive definition needs no template and never reads the component getter.
        return annotation.standalone ?? ɵɵdefineDirective({ type: declaration }).standalone === true;
      }
    }
  }

  const type = getNgType(declaration);
  if (type === 'Injectable' || type === 'NgModule') {
    return false;
  }

  const metadata = collectDeclarations(declaration);

  return (type ? metadata[type] : metadata).standalone === true;
}
