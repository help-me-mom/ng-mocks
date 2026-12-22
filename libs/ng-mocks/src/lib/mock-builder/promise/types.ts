// istanbul ignore file

import { InjectionToken, Provider } from '@angular/core';

import { Type } from '../../common/core.types';
import { NgModuleWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import { ConfigDefaults } from '../config';
import { IMockBuilderConfigAll, IMockBuilderProvider } from '../types';

export type BuilderData = {
  configDef: Map<Type<any> | InjectionToken<any> | string, any>;
  configDefault: IMockBuilderConfigAll;
  moduleImports: NgModuleWithProviders[];
  defValue: Map<Type<any> | InjectionToken<any> | string, any>;
  excludeDef: Set<Type<any> | InjectionToken<any> | string>;
  keepDef: Set<Type<any> | InjectionToken<any> | string>;
  mockDef: Set<Type<any> | InjectionToken<any> | string>;
  providerDef: Map<Type<any> | InjectionToken<any> | string, Provider>;
  replaceDef: Set<Type<any> | InjectionToken<any> | string>;
};

export type ResolvedBuilderData = BuilderData & { defaultConfigs: ConfigDefaults; forwardRefs: Map<unknown, unknown> };

export type BuilderRequest = Omit<BuilderData, 'providerDef'> & {
  pendingMocks?: Set<unknown>;
  roots?: BuilderData['configDef'];
  providers: Array<{ provider: IMockBuilderProvider } | { remove: Type<unknown> | InjectionToken<unknown> | string }>;
};

export type NgMeta = {
  declarations: Array<Type<any>>;
  imports: Array<Type<any> | NgModuleWithProviders>;
  providers: IMockBuilderProvider[];
};
