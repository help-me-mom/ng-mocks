import * as angularCore from '@angular/core';

import funcGetGlobal from './func.get-global';

// Keep optional Angular exports out of static imports on older targets.
const { ɵisComponentDefPendingResolution: pending } = { ...angularCore };
const reflection = new angularCore.ɵReflectionCapabilities();

// Reading a JIT component definition can compile a still-pending external template.
export const getComponentAnnotation = (declaration: angularCore.Type<unknown>): angularCore.Component | undefined => {
  if (Object.getOwnPropertyDescriptor(declaration, 'ɵcmp')?.get) {
    for (const annotation of reflection.annotations(declaration).reverse()) {
      if (annotation instanceof angularCore.Component) {
        return annotation;
      }
    }
  }
  return undefined;
};

export const checkComponentResources = (
  type: angularCore.Type<unknown>,
  metadata = getComponentAnnotation(type),
): boolean => {
  // Ivy can keep templateUrl on the annotation after resolution.
  // Only the JIT getter can distinguish a loaded template from a pending one.
  const external =
    metadata &&
    (metadata.styleUrl ||
      metadata.styleUrls?.length ||
      (metadata.templateUrl && !Object.prototype.hasOwnProperty.call(metadata, 'template')));
  if (external) {
    try {
      Object.getOwnPropertyDescriptor(type, 'ɵcmp')?.get?.call(type);
    } catch (error) {
      if (error instanceof Error && error.message.indexOf(' is not resolved:') !== -1) {
        return true;
      }
      throw error;
    }
  }
  return false;
};

// Older Ivy compilers expose no queue. TestBed can also reset the queue while
// the original definition still awaits an external template or stylesheet.
export const isComponentPending = (type: angularCore.Type<unknown>, metadata?: angularCore.Component): boolean => {
  // The compiler reads inherited definitions even when the child has an inline template.
  let current = type;
  while (current && 'ɵcmp' in current) {
    if ((pending && pending(current)) || checkComponentResources(current, current === type ? metadata : undefined)) {
      return true;
    }
    current = Object.getPrototypeOf(current);
  }
  return false;
};

/**
 * Helper function to safely access Angular's reflectComponentType API.
 * This API is available in Angular 14+ and is used for runtime reflection
 * of component metadata, particularly for signal inputs/outputs.
 */
export default (def: any): any => {
  const global = funcGetGlobal();

  // Use test override if present, otherwise use real API
  const reflectApi = 'reflect' + 'ComponentType'; // Avoid build tool processing
  const reflectComponentType = global.__ngMocksReflectComponentType ?? (angularCore as any)[reflectApi];

  if (!reflectComponentType) {
    return undefined;
  }

  return reflectComponentType(def);
};
