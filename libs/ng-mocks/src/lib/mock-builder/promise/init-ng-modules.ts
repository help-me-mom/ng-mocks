import { flatten } from '../../common/core.helpers';
import coreReflectProvidedIn from '../../common/core.reflect.provided-in';
import { AnyDeclaration, Type } from '../../common/core.types';
import errorJestMock from '../../common/error.jest-mock';
import { getProviderName } from '../../common/func.get-name';
import { isNgDef } from '../../common/func.is-ng-def';
import { isStringOrInjectionToken } from '../../common/func.is-ng-injection-token';
import { isNgModuleDefWithProviders } from '../../common/func.is-ng-module-def-with-providers';
import { isStandalone } from '../../common/func.is-standalone';
import ngMocksUniverse, { getDeclarationConfig } from '../../common/ng-mocks-universe';
import markExported from '../../mock/mark-exported';
import getReplacementModule, { findReplacementOwner } from '../../mock-module/get-replacement-module';
import markProviders, { touchProvider } from '../../mock-module/mark-providers';

import getRootProviderKeepProvider from './get-root-provider-keep-provider';
import initModule from './init-module';
import { BuilderData, NgMeta } from './types';

const skipDef = (def: any): boolean =>
  ngMocksUniverse.touches.has(def) || isNgDef(def) || isStringOrInjectionToken(def);

const handleDef = (
  { imports, declarations, providers }: NgMeta,
  def: any,
  entriesByModule: Map<any, BuilderData['moduleImports']>,
): void => {
  if (!skipDef(def)) {
    errorJestMock(def);
  }

  let touched = false;

  if (isNgDef(def, 'm')) {
    for (const entry of initModule(def, entriesByModule)) {
      imports.push(entry);
      if (isNgModuleDefWithProviders(entry) && entry.providers) {
        for (const provider of flatten(entry.providers)) {
          touchProvider(provider);
        }
      }
    }
    touched = true;
  }

  if (isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p')) {
    const selected = ngMocksUniverse.getBuildDeclaration(def);
    if (isStandalone(selected)) {
      imports.push(selected);
    } else if (ngMocksUniverse.getResolution(def) === 'replace') {
      const owner = isStandalone(def) ? getReplacementModule(selected) : findReplacementOwner(selected);
      if (!owner) {
        declarations.push(selected);
      } else if (imports.indexOf(owner) === -1) {
        imports.push(owner);
      }
    } else {
      declarations.push(selected);
    }
    touched = true;
  }

  if (isNgDef(def, 'i') || !isNgDef(def)) {
    const mock = ngMocksUniverse.builtProviders.get(def);
    if (mock && typeof mock !== 'string' && isNgDef(mock, 't') === false) {
      providers.push(mock);
      touched = true;
    }
  }

  if (touched) {
    markExported(def);
    ngMocksUniverse.touches.add(def);
  }
};

const isExportedOnRoot = (def: any, configInstance: Map<any, { exported?: Set<any> }>): undefined | Type<any> => {
  const cnfInstance = configInstance.get(def);
  if (!cnfInstance?.exported) {
    return def;
  }

  // An explicit root import keeps its position even if a later module re-exports it.
  const cnfDef = getDeclarationConfig(def);
  if (isNgDef(def, 'm') && (cnfDef.onRoot || !cnfDef.dependency)) {
    return def;
  }

  for (const parent of cnfInstance.exported) {
    const returnModule = isExportedOnRoot(parent, configInstance);
    // istanbul ignore else
    if (returnModule) {
      return returnModule;
    }
  }

  return undefined;
};

// Resolve modules first without repeating metadata lookups in a sort comparator.
const orderDefinitions = ({ mockDef, keepDef, replaceDef }: BuilderData) => {
  const modules = [];
  const declarations = [];
  for (const group of [mockDef, keepDef, replaceDef]) {
    for (const def of group) {
      if (isNgDef(def, 'm')) {
        modules.push(def);
      } else {
        declarations.push(def);
      }
    }
  }
  return [...modules, ...declarations];
};

export default (data: BuilderData, entriesByModule: Map<any, BuilderData['moduleImports']>) => {
  const { configDefault, keepDef } = data;
  const meta: NgMeta = { imports: [], declarations: [], providers: [] };

  const processed = new Set<AnyDeclaration<any>>();
  const forgotten: AnyDeclaration<any>[] = [];

  // Adding suitable leftovers.
  for (const originalDef of orderDefinitions(data)) {
    const def =
      entriesByModule.get(originalDef)?.some(entry => entry.providers) && isNgDef(originalDef, 'm')
        ? originalDef
        : isExportedOnRoot(originalDef, ngMocksUniverse.configInstance);
    if (def === undefined || processed.has(def)) {
      continue;
    }
    const cnfDef = getDeclarationConfig(def);
    processed.add(def);
    cnfDef.onRoot = cnfDef.onRoot || !cnfDef.dependency;

    if (isNgDef(def, 'm') && cnfDef.onRoot) {
      handleDef(meta, def, entriesByModule);
    } else if (!cnfDef.dependency && cnfDef.export && (isNgDef(def, 'i') || !isNgDef(def))) {
      handleDef(meta, def, entriesByModule);
      markProviders([def]);
    } else if (!cnfDef.dependency && cnfDef.export) {
      handleDef(meta, def, entriesByModule);
    } else if (!ngMocksUniverse.touches.has(def) && !cnfDef.dependency) {
      handleDef(meta, def, entriesByModule);
    } else if (
      cnfDef.dependency &&
      !cnfDef.__internal &&
      configDefault.dependency &&
      coreReflectProvidedIn(def) !== 'root' &&
      (typeof def !== 'object' || !(def as any).__ngMocksSkip)
    ) {
      forgotten.push(def);
    }
  }

  // Checking missing dependencies
  const globalFlags = ngMocksUniverse.global.get('flags');
  let missingDependencyPolicy: string | undefined;
  for (const def of forgotten) {
    if (ngMocksUniverse.touches.has(def)) {
      continue;
    }

    const depName = getProviderName(def);
    const errorMessages = ['Error:'];
    const defStr = ngMocksUniverse.getResolution(def);

    if (depName === 'Object') {
      errorMessages.push(
        `A provider object has been incorrectly passed to the`,
        `MockerBuilder ${defStr}() method. Did you mean to use`,
        `MockerBuilder.provide()?`,
      );
    } else {
      errorMessages.push(
        `MockBuilder has found a missing dependency: ${depName}.`,
        'It means no module provides it.',
        'Please, use the "export" flag if you want to add it explicitly.',
        'https://ng-mocks.sudo.eu/api/MockBuilder#export-flag',
      );
    }

    const errorMessage = errorMessages.join(' ');

    missingDependencyPolicy = globalFlags.onMockBuilderMissingDependency;
    if (missingDependencyPolicy === 'warn') {
      console.warn(errorMessage);
    } else if (missingDependencyPolicy === 'throw') {
      throw new Error(errorMessage);
    }
  }

  // Keep class sentinels until modules have selected their own providers.
  for (let index = 0; index < meta.providers.length; index += 1) {
    const def = meta.providers[index];
    const provider = typeof def === 'function' && keepDef.has(def) && getRootProviderKeepProvider(def);
    if (provider) {
      meta.providers[index] = provider;
      ngMocksUniverse.builtProviders.set(def, provider);
    }
  }

  return { ...meta, missingDependencyPolicy };
};
