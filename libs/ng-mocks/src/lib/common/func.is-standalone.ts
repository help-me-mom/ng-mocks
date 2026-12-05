import { Component, VERSION, ɵReflectionCapabilities as ReflectionCapabilities } from '@angular/core';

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
        return annotation.standalone ?? Number(VERSION.major) >= 19;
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
