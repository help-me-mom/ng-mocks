import { InjectionToken } from '@angular/core';
import * as angularCore from '@angular/core';

import coreReflectParametersResolve from '../../common/core.reflect.parameters-resolve';
import { isNgDef } from '../../common/func.is-ng-def';
import ngMocksUniverse from '../../common/ng-mocks-universe';
import { ConfigDefaults } from '../config';
import { IMockBuilderConfigKeep } from '../types';

import extractDep from './extract-dep';

export type RootDependencySettings = Map<unknown, IMockBuilderConfigKeep['rootDependencies']>;

export interface RootDependencyPolicies {
  declarations: Map<unknown, 'keep' | 'mock'>;
  constructorParameters: Map<unknown, Set<unknown>>;
  realTokens?: Map<unknown, InjectionToken<unknown>>;
}

export const environmentInitializer = (angularCore as any).ENVIRONMENT_INITIALIZER;

export const getRootDependencySetting = (
  def: any,
  config: Map<any, IMockBuilderConfigKeep>,
  defaults: ConfigDefaults,
) => config.get(def)?.rootDependencies ?? defaults.get(def)?.rootDependencies;

export const collectRootDependencySettings = (
  config: Map<any, IMockBuilderConfigKeep>,
  defaults: ConfigDefaults,
): RootDependencySettings => {
  const settings: RootDependencySettings = new Map();
  // initUniverse discovers imports of non-shallow standalone declarations even when they need no metadata override.
  for (const def of new Set([...config.keys(), ...ngMocksUniverse.touches])) {
    if (
      environmentInitializer &&
      ngMocksUniverse.getBuildDeclaration(def) === def &&
      (isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p'))
    ) {
      settings.set(def, getRootDependencySetting(def, config, defaults));
    }
  }

  return settings;
};

export default (settings: RootDependencySettings): RootDependencyPolicies | undefined => {
  const declarations = new Map<unknown, 'keep' | 'mock'>();
  const constructorParameters = new Map<unknown, Set<unknown>>();
  let realTokens: RootDependencyPolicies['realTokens'];
  for (const [def, policy] of settings) {
    if (!policy) {
      continue;
    }
    declarations.set(def, policy);
    if (policy === 'keep') {
      realTokens ??= new Map();
    }
    // Self and Host constrain this request to a node injector. A provider factory must keep its own root lookup.
    const parameters = coreReflectParametersResolve(def)
      .filter(Array.isArray)
      .filter(decorators => {
        const flags = decorators.filter(Boolean).map(flag => flag.ngMetadataName);
        return flags.indexOf('Self') === -1 && flags.indexOf('Host') === -1;
      });
    constructorParameters.set(def, new Set(parameters.map(extractDep)));
  }

  return declarations.size > 0 ? { declarations, constructorParameters, realTokens } : undefined;
};
