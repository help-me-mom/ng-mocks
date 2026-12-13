import { NgModule } from '@angular/core';
import { TestModuleMetadata } from '@angular/core/testing';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import coreReflectModuleResolve from '../common/core.reflect.module-resolve';
import funcGetType from '../common/func.get-type';
import { isNgDef } from '../common/func.is-ng-def';
import { isNgInjectionToken } from '../common/func.is-ng-injection-token';
import { isNgModuleDefWithProviders } from '../common/func.is-ng-module-def-with-providers';
import { isStandalone } from '../common/func.is-standalone';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { MockComponent } from '../mock-component/mock-component';
import { MockDirective } from '../mock-directive/mock-directive';
import { MockModule } from '../mock-module/mock-module';
import { MockPipe } from '../mock-pipe/mock-pipe';
import mockProvider from '../mock-service/mock-provider';

type Data = {
  declarations: any[];
  destructured: Set<unknown>;
  exclude: Set<any>;
  hasWrappers: boolean;
  imports: any[];
  keep: Set<any>;
  mock: any[];
  optional: Map<any, any>;
  provided: Set<unknown>;
  providers: any[];
  skip: Set<any>;
};

const skipDef = (def: any, skip: Set<any>, exclude: Set<any>): boolean => {
  if (skip.has(def)) {
    return true;
  }
  skip.add(def);

  return exclude.has(def);
};

const createMetaHandler = ({ imports, declarations, provided, providers }: Data, def: any): void => {
  if (isNgDef(def, 'm')) {
    imports.push(def);
  } else if (isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p')) {
    (isStandalone(def) ? imports : declarations).push(def);
    if (isNgDef(def, 'p') && !provided.has(def)) {
      providers.push(def);
    }
  } else if (!isNgInjectionToken(def) && !provided.has(def)) {
    providers.push(def);
  }
};

const createMeta = (data: Data): TestModuleMetadata => {
  const { keep, skip, optional, exclude, imports, declarations, providers } = data;
  for (const proto of keep) {
    if (skip.has(proto) || exclude.has(proto) || optional.has(proto)) {
      continue;
    }
    createMetaHandler(data, proto);
  }

  return { declarations, imports, providers };
};

const typeMap: Array<[any, string]> = [
  ['m', 'module'],
  ['c', 'component'],
  ['d', 'directive'],
  ['p', 'pipe'],
];

const getType = (def: any, keep: Set<any>): string => {
  if (isNgModuleDefWithProviders(def)) {
    return 'module-with-providers';
  }
  for (const [flag, value] of typeMap) {
    if (isNgDef(def, flag)) {
      return flag === 'm' && keep.has(def) ? `${value}-keep` : value;
    }
  }

  return '';
};

const includeProvider = ({ provided, exclude }: Data, token: unknown): boolean => {
  // A wrapper can provide a class that still needs a declaration.
  provided.add(token);

  return !exclude.has(token);
};

class WrapperModule {}
NgModule()(WrapperModule);

const handleModuleWithProviders = (data: Data, def: any, nested: boolean): void => {
  if (data.skip.has(def.ngModule) && !def.providers?.length) {
    return;
  }
  data.skip.add(def.ngModule);
  if (data.exclude.has(def.ngModule)) {
    return;
  }

  // Keep the wrapper in import order without declaring an earlier bare module's contents twice.
  const ngModule = data.destructured.has(def.ngModule) ? WrapperModule : def.ngModule;
  const providers = flatten(def.providers || []);
  const included = providers.filter(provider => includeProvider(data, funcGetType(provider)));
  const wrapper =
    ngModule === def.ngModule && providers.length === included.length ? def : { ...def, ngModule, providers: included };
  const resolved = data.keep.has(def.ngModule) ? wrapper : MockModule(wrapper);
  if (!nested) {
    data.imports.push(resolved);
    return;
  }

  // Angular registers a nested wrapper's providers after its imports and before the parent's own providers.
  if (ngModule !== WrapperModule) {
    data.imports.push(resolved.ngModule);
  }
  data.providers.push(...(resolved.providers ?? []));
};

const handleDeclaration = (data: Data, def: any, callback: any, bucket: any[]): void => {
  if (skipDef(def, data.skip, data.exclude)) {
    return;
  }

  bucket.push(data.keep.has(def) ? def : callback(def));
};

const handleDestructuring = (data: Data, def: any, callback: any): void => {
  if (skipDef(def, data.skip, data.exclude)) {
    return;
  }

  data.destructured.add(def);
  const meta = coreReflectModuleResolve(def);
  // Angular registers module providers before wrapper providers and TestBed providers last.
  const scope = data.hasWrappers ? { ...data, providers: [] } : data;
  for (const toMock of flatten([meta.declarations, meta.imports])) {
    callback(scope, toMock);
  }
  for (const toMock of meta.providers ? flatten(meta.providers) : []) {
    resolveProvider(scope, toMock);
  }
  if (data.hasWrappers && scope.providers.length > 0) {
    class ProvidersModule {}
    NgModule({ providers: scope.providers })(ProvidersModule);
    data.imports.push(ProvidersModule);
  }
};

const resolveProvider = (data: Data, def: any): void => {
  const token = funcGetType(def);
  if (!includeProvider(data, token)) {
    return;
  }

  const providerDef = data.keep.has(token) ? def : mockProvider(def);
  if (providerDef) {
    data.providers.push(providerDef);
  }
};

const resolveMap: Record<string, any> = {
  component: MockComponent,
  directive: MockDirective,
  pipe: MockPipe,
};

const resolveHandler = (data: Data, type: string, def: any, skipDestruction: boolean): void => {
  if (type === 'module-with-providers') {
    handleModuleWithProviders(data, def, skipDestruction);
  } else if (type === 'module-keep') {
    handleDeclaration(data, def, MockModule, data.imports); // MockModule will not be called because the def is kept.
  } else if (type === 'module' && skipDestruction) {
    handleDeclaration(data, def, MockModule, data.imports);
  } else if (type === 'module') {
    handleDestructuring(data, def, resolve);
  } else if (resolveMap[type]) {
    handleDeclaration(data, def, resolveMap[type], isStandalone(def) ? data.imports : data.declarations);
  } else {
    resolveProvider(data, def);
  }
};

const resolve = (data: Data, proto: any, skipDestruction = true): void => {
  if (!proto) {
    return;
  }

  const type = getType(proto, data.keep);
  let def: any;

  // an attempt to replace declarations.
  if (type !== 'module-with-providers') {
    const value = data.optional.get(proto);
    if (value && value !== proto) {
      def = value;
      data.keep.add(def);
    }
  }
  if (!def) {
    def = proto;
  }

  resolveHandler(data, type, def, skipDestruction);
};

const generateDataWithUniverse = (keep: Set<any>, mock: any[], exclude: Set<any>, optional: Map<any, any>): void => {
  for (const k of ngMocksUniverse.getDefaults().keys()) {
    const v = ngMocksUniverse.getBuildDeclaration(k);
    if (keep.has(k) || mock.indexOf(k) !== -1 || exclude.has(k)) {
      continue;
    }
    optional.set(k, v);

    if (v === null) {
      exclude.add(k);
    } else if (v === undefined) {
      mock.push(k);
    } else if (k === v) {
      keep.add(k);
    }
  }
};

const generateData = (protoKeep: any, protoMock: any, protoExclude: any): Data => {
  const keep = new Set(flatten(protoKeep || []));
  const mock = [];
  const seen = new Set();
  for (const def of flatten(protoMock || [])) {
    if (!seen.has(def)) {
      seen.add(def);
      mock.push(def);
    } else if (isNgModuleDefWithProviders(def)) {
      // View Engine deduplicates imports by identity. Each wrapper contributes providers.
      mock.push({ ...def });
    }
  }
  const exclude = new Set(flatten(protoExclude || []));
  const optional = new Map();
  generateDataWithUniverse(keep, mock, exclude, optional);

  return {
    declarations: [],
    destructured: new Set(),
    exclude,
    hasWrappers: [...seen].some(
      def =>
        isNgModuleDefWithProviders(def) ||
        (isNgDef(def, 'm') &&
          !keep.has(def) &&
          !exclude.has(def) &&
          flatten(coreReflectModuleResolve(def).imports || []).some(isNgModuleDefWithProviders)),
    ),
    imports: [],
    keep,
    mock,
    optional,
    provided: new Set(),
    providers: [],
    skip: new Set(),
  };
};

export default (keep: any, mock: any = null, exclude: any = null): TestModuleMetadata => {
  const data: Data = generateData(keep, mock, exclude);

  const keys = ['ngMocksDepsResolution', 'mockNgDefResolver'];
  const previous = new Map<string, any>();
  for (const key of keys) {
    if (ngMocksUniverse.config.has(key)) {
      previous.set(key, ngMocksUniverse.config.get(key));
    }
  }

  try {
    const resolutions = new Map();
    ngMocksUniverse.config.set('ngMocksDepsResolution', resolutions);
    for (const mockDef of data.keep) {
      resolutions.set(mockDef, 'keep');
    }
    for (const mockDef of data.exclude) {
      resolutions.set(mockDef, 'exclude');
    }

    ngMocksUniverse.config.set('mockNgDefResolver', new CoreDefStack());
    for (const def of data.mock) {
      resolutions.set(def, 'mock');
      if (data.optional.has(def)) {
        continue;
      }
      resolve(data, def, false);
    }
    return createMeta(data);
  } finally {
    for (const key of keys) {
      if (previous.has(key)) {
        ngMocksUniverse.config.set(key, previous.get(key));
      } else {
        ngMocksUniverse.config.delete(key);
      }
    }
  }
};
