import { NgModule, Provider } from '@angular/core';
import { TestModuleMetadata } from '@angular/core/testing';

import CoreDefStack from '../common/core.def-stack';
import { flatten } from '../common/core.helpers';
import coreReflectModuleResolve from '../common/core.reflect.module-resolve';
import { resolveForwardRef } from '../common/func.extract-forward-ref';
import { isNgDef } from '../common/func.is-ng-def';
import { isStringOrInjectionToken } from '../common/func.is-ng-injection-token';
import { isNgModuleDefWithProviders } from '../common/func.is-ng-module-def-with-providers';
import { isStandalone } from '../common/func.is-standalone';
import {
  getModuleProviders,
  getProviderAlias,
  getProviderTarget,
  resolveModuleEntry,
} from '../common/func.resolve-module-entry';
import funcResolveProvider, {
  canShareRecipe,
  getProviderSource,
  shareProviderRecipes,
} from '../common/func.resolve-provider';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { rememberGutsImport, rememberGutsImports } from '../mock/check-guts-cache';
import { MockComponent } from '../mock-component/mock-component';
import { MockDirective } from '../mock-directive/mock-directive';
import { MockModule, resolveMockModule } from '../mock-module/mock-module';
import { MockPipe } from '../mock-pipe/mock-pipe';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import mockProvider from '../mock-service/mock-provider';
import collectDeclarations from '../resolve/collect-declarations';

type ProviderGroup = { owner?: object; providers: Provider[] };

type Data = {
  declarations: any[];
  destructured: Set<unknown>;
  exclude: Set<any>;
  imports: any[];
  keep: Set<any>;
  mock: any[];
  moduleProviders: ProviderGroup[];
  nestedProviders: ProviderGroup[];
  optional: Map<any, any>;
  ownedImports: Map<object, object | undefined>;
  ownedProviders: Provider[][];
  provided: Set<unknown>;
  providers: any[];
  resolveProvider: (entry: unknown) => unknown;
  resolver: CoreDefStack<unknown, unknown>;
  skip: Set<any>;
};

const skipDef = (def: any, skip: Set<any>, exclude: Set<any>): boolean => {
  if (skip.has(def)) {
    return true;
  }
  skip.add(def);

  return exclude.has(def);
};

// Only rewrite lists created here. Kept modules and caller-owned wrappers retain their own recipes.
const trackProviderList = ({ ownedProviders }: Data, providers: Provider[]): void => {
  for (const provider of providers) {
    const source = getProviderSource(provider);
    if (!source || !canShareRecipe(source)) {
      continue;
    }
    // The resolved copy uses getters even for static flags. Leave dynamic flags lazy.
    const multi = helperExtractPropertyDescriptor(source, 'multi');
    if (!multi || multi.get || multi.value) {
      ownedProviders.push(providers);
      return;
    }
  }
};

// A later import must see the providers of earlier modules. Leave trailing
// providers in TestBed when no wrapper needs to run after them.
const flushModuleProviders = (data: Data): void => {
  for (const { owner, providers } of data.moduleProviders) {
    class ProvidersModule {}
    trackProviderList(data, providers);
    NgModule({ providers })(ProvidersModule);
    data.ownedImports.set(ProvidersModule, owner);
    data.imports.push(ProvidersModule);
  }
  data.moduleProviders.length = 0;
};

const addImport = (data: Data, def: unknown): void => {
  flushModuleProviders(data);
  data.imports.push(def);
};

// A kept class needs a fallback only if the imported modules do not provide it.
// A standalone component can import a module, but its own providers are local to the node.
const collectImportedProviders = (imports: unknown[], fallback: Set<unknown>) => {
  const registered = new Set<object>();
  const pending = flatten(imports);
  const visited = new Set<unknown>();
  let index = 0;
  while (index < pending.length) {
    const entry = resolveModuleEntry(pending[index]);
    index += 1;
    if (visited.has(entry)) {
      continue;
    }
    visited.add(entry);
    let providers: NgModule['providers'];
    if (entry.wrapper) {
      pending.push(entry.token);
      providers = getModuleProviders(entry);
    } else {
      const meta = collectDeclarations(entry.value);
      flatten(meta.NgModule?.imports ?? meta.Component?.imports ?? [], pending);
      // Re-exported modules contribute providers even when they are absent from imports.
      flatten(meta.NgModule?.exports ?? [], pending);
      providers = meta.NgModule?.providers;
    }
    for (const provider of flatten(providers ?? [])) {
      const { token, value } = resolveModuleEntry(provider);
      fallback.delete(token);
      registered.add(value);
    }
  }
  return registered;
};

// Extra keep targets are outside the ordered module list. Explicit mocks override their providers.
const createMetaHandler = ({ imports, declarations, provided }: Data, def: any, fallback: Set<Provider>): void => {
  if (isNgDef(def, 'm')) {
    imports.push(def);
  } else if (isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p')) {
    (isStandalone(def) ? imports : declarations).push(def);
    if (isNgDef(def, 'p') && !provided.has(def)) {
      fallback.add(def);
    }
  } else if (!isStringOrInjectionToken(def) && !provided.has(def)) {
    fallback.add(def);
  }
};

const createMeta = (data: Data) => {
  const { keep, skip, optional, exclude, imports, declarations, providers } = data;
  const fallback = new Set<Provider>();
  for (const proto of keep) {
    if (skip.has(proto) || exclude.has(proto) || optional.has(proto)) {
      continue;
    }
    createMetaHandler(data, proto, fallback);
  }

  for (const entry of imports) {
    if (isNgModuleDefWithProviders(entry)) {
      flushModuleProviders(data);
      break;
    }
  }
  const selected: Provider[] = [];
  for (const group of data.moduleProviders) {
    selected.push(...group.providers);
  }
  selected.push(...providers);
  trackProviderList(data, selected);
  if (fallback.size > 0 || data.ownedProviders.length > 0) {
    const registered = collectImportedProviders(imports, fallback);
    for (const list of data.ownedProviders) {
      shareProviderRecipes(list, registered);
    }
    selected.push(...fallback);
  }
  return { declarations, imports, providers: selected };
};

const typeMap: Array<[any, string]> = [
  ['m', 'module'],
  ['c', 'component'],
  ['d', 'directive'],
  ['p', 'pipe'],
];

const getType = (def: any, keep: Set<any>): string => {
  if (resolveModuleEntry(def).wrapper) {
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
  const entry = resolveModuleEntry(def);
  const source = entry.token;
  // Keep the wrapper in import order without declaring an earlier bare module's contents twice.
  const ngModule = data.destructured.has(source) ? WrapperModule : source;
  const keep = data.keep.has(source);
  // A retained sibling can already have excluded the module that the wrapper would use.
  if (data.exclude.has(source) || (!keep && data.resolver.has(ngModule) && !data.resolver.get(ngModule))) {
    return;
  }

  // Read only active wrapper lists. Each occurrence still contributes its providers.
  const original = flatten(getModuleProviders(entry) ?? []);
  // An exclusion belongs to this wrapper even when it removes the provider from the result.
  const tokens = new Set<unknown>([def]);
  const providers: unknown[] = [];
  for (const input of original) {
    const provider = data.resolveProvider(input);
    const { token } = resolveModuleEntry(provider);
    tokens.add(token);
    if (includeProvider(data, token)) {
      providers.push(provider);
    }
  }
  if (data.skip.has(source) && providers.length === 0) {
    return;
  }
  data.skip.add(source);

  // Keep plain wrappers intact. Snapshot getters and give repeated View Engine imports distinct identities.
  const changed =
    ngModule !== entry.module ||
    original.some((provider, index) => provider !== providers[index]) ||
    ['ngModule', 'providers'].some(key => helperExtractPropertyDescriptor(def, key)?.get) ||
    data.imports.indexOf(def) !== -1;
  const wrapper = changed ? { ngModule, providers } : def;
  const resolved = keep ? wrapper : resolveMockModule(wrapper, data.resolver);
  if (!nested) {
    if (changed && resolved.providers) {
      trackProviderList(data, resolved.providers);
    }
    // A caller can copy the imports array. Only tag wrappers created for this request.
    if (resolved !== wrapper) {
      data.ownedImports.set(resolved, undefined);
      rememberGutsImport(resolved, data.optional, resolved.ngModule, tokens);
    }
    addImport(data, resolved);
    return;
  }

  // Angular registers a nested wrapper's providers after its imports and before the parent's own providers.
  const imported = ngModule === WrapperModule ? undefined : { ngModule: resolved.ngModule };
  if (imported) {
    // Keep choices on a request-owned entry even when callers copy both metadata arrays.
    data.ownedImports.set(imported, undefined);
    rememberGutsImport(imported, data.optional, resolved.ngModule, tokens);
    addImport(data, imported);
  }
  const recipes = resolved.providers;
  if (recipes?.length) {
    data.nestedProviders.push({ owner: imported, providers: [...recipes] });
  }
};

const handleDeclaration = (data: Data, def: any, callback: any, asImport: boolean): void => {
  if (skipDef(def, data.skip, data.exclude)) {
    return;
  }

  const declaration = data.keep.has(def) ? def : callback(def);
  if (asImport) {
    if (declaration !== def) {
      rememberGutsImport(declaration, data.optional);
    }
    addImport(data, declaration);
  } else {
    data.declarations.push(declaration);
  }
};

const handleDestructuring = (data: Data, def: any, callback: any): void => {
  if (skipDef(def, data.skip, data.exclude)) {
    return;
  }

  data.destructured.add(def);
  const meta = coreReflectModuleResolve(def);
  // Angular registers module providers before wrapper providers and TestBed providers last.
  const scope: Data = { ...data, providers: [], nestedProviders: [] };
  for (const toMock of flatten([meta.declarations, meta.imports])) {
    callback(scope, resolveForwardRef(toMock, data.resolver.forwardRefs));
  }
  // Re-exported modules contribute providers. Their declarations stay in the exporting module.
  for (const entry of flatten(meta.exports ?? [])) {
    const exported = resolveForwardRef(entry, data.resolver.forwardRefs);
    if (isNgDef(exported, 'm')) {
      callback(scope, exported);
    }
  }
  for (const toMock of flatten(meta.providers || [])) {
    resolveProvider(scope, data.resolveProvider(toMock));
  }
  // Keep the original flush order. Only the nested wrapper's own providers can be superseded.
  data.moduleProviders.push(...scope.nestedProviders);
  if (scope.providers.length > 0) {
    const previous = data.moduleProviders[data.moduleProviders.length - 1];
    if (previous && !previous.owner) {
      previous.providers.push(...scope.providers);
    } else {
      data.moduleProviders.push({ providers: scope.providers });
    }
  }
};

const resolveProvider = (data: Data, def: any): void => {
  const entry = resolveModuleEntry(def);
  const { token } = entry;
  if (isStringOrInjectionToken(def) || !includeProvider(data, token)) {
    return;
  }

  // An explicit choice for the alias takes precedence over its target.
  const keep =
    data.keep.has(token) ||
    (def !== token &&
      ngMocksUniverse.getResolution(token) !== 'mock' &&
      getProviderAlias(entry) &&
      data.keep.has(getProviderTarget(entry, 'useExisting')));
  const providerDef = keep ? def : mockProvider(def);
  if (providerDef) {
    data.providers.push(
      def !== token && def !== providerDef && def.multi ? { ...providerDef, multi: true } : providerDef,
    );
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
  } else if (type === 'module-keep' || (type === 'module' && skipDestruction)) {
    handleDeclaration(data, def, MockModule, true);
  } else if (type === 'module') {
    handleDestructuring(data, def, resolve);
  } else if (resolveMap[type]) {
    handleDeclaration(data, def, resolveMap[type], isStandalone(def));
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
  const resolver = new CoreDefStack();
  const resolved = new Map<object, object>();
  const reference = (entry: unknown) => resolveForwardRef(entry, resolver.forwardRefs);
  const provider = (entry: unknown) => funcResolveProvider(entry, resolved, resolver.forwardRefs);
  const keep = new Set(flatten(protoKeep ?? []).map(reference));
  const mock = [];
  const seen = new Set();
  for (const input of flatten(protoMock ?? [])) {
    const def = provider(input);
    if (def && typeof def === 'object' && 'provide' in def) {
      // Each recipe counts. A later bare class can override this recipe again.
      seen.delete(def.provide);
      mock.push(def);
    } else if (!seen.has(def) || (def && typeof def === 'object' && 'ngModule' in def)) {
      seen.add(def);
      mock.push(def);
    }
  }
  const exclude = new Set(flatten(protoExclude ?? []).map(reference));
  const optional = new Map();
  generateDataWithUniverse(keep, mock, exclude, optional);

  return {
    declarations: [],
    destructured: new Set(),
    exclude,
    imports: [],
    keep,
    mock,
    moduleProviders: [],
    nestedProviders: [],
    optional,
    ownedImports: new Map(),
    ownedProviders: [],
    provided: new Set(),
    providers: [],
    resolveProvider: provider,
    resolver,
    skip: new Set(),
  };
};

export default (keep: any, mock: any = null, exclude: any = null): TestModuleMetadata => {
  const data: Data = generateData(keep, mock, exclude);
  const keys = ['ngMocksDepsResolution', 'mockNgDefResolver', 'ngMocksGutsDependencies'];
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

    ngMocksUniverse.config.delete('ngMocksGutsDependencies');
    ngMocksUniverse.config.set('mockNgDefResolver', data.resolver);
    for (const def of data.mock) {
      if (!resolutions.has(def)) {
        resolutions.set(def, 'mock');
      }
    }
    for (const def of data.mock) {
      if (data.optional.has(def)) {
        continue;
      }
      resolve(data, def, false);
    }
    const metadata = createMeta(data);
    // TestBed can rebuild the selected mocks when the imports also include a real module.
    // Global defaults are discovered by the builder only when a dependency needs them.
    for (const def of data.optional.keys()) {
      resolutions.delete(def);
    }
    rememberGutsImports(metadata, resolutions, data.ownedImports);
    return metadata;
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
