import { Component, Directive, NgModule } from '@angular/core';

import collectDeclarations, { resolveDirectiveMetadata } from '../resolve/collect-declarations';

import coreReflectBodyCatch from './core.reflect.body-catch';

export default (
  def: any,
): Directive &
  Partial<Component> &
  NgModule & {
    hostBindings?: Array<[string, any]>;
    hostListeners?: Array<[string, any, any]>;
    imports?: any[];
    standalone?: boolean;
  } =>
  coreReflectBodyCatch((arg: any) => {
    const metadata = resolveDirectiveMetadata(collectDeclarations(arg), arg);
    if (metadata) {
      return metadata;
    }

    throw new Error('Cannot resolve declarations');
  })(def);
