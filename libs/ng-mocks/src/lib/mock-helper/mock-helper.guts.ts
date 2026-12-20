import { NgModule, Provider } from '@angular/core';
import { TestModuleMetadata } from '@angular/core/testing';

import { flatten } from '../common/core.helpers';
import coreReflectModuleResolve from '../common/core.reflect.module-resolve';
import { resolveForwardRef } from '../common/func.extract-forward-ref';
import { isNgDef } from '../common/func.is-ng-def';
import { isStringOrInjectionToken } from '../common/func.is-ng-injection-token';
import { isNgModuleDefWithProviders, NgModuleWithProviders } from '../common/func.is-ng-module-def-with-providers';
import { isStandalone } from '../common/func.is-standalone';
import {
  getModuleProviders,
  getMultiMock,
  getProviderAlias,
  getProviderTarget,
  isMultiProvider,
  resolveModuleEntry,
} from '../common/func.resolve-module-entry';
import { shareProviderRecipes } from '../common/func.resolve-provider';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { rememberGutsImport, rememberGutsImports } from '../mock/check-guts-cache';
import { hasGutsChanges } from '../mock/has-guts-changes';
import { MockComponent } from '../mock-component/mock-component';
import { MockDirective } from '../mock-directive/mock-directive';
import { findReplacementOwner } from '../mock-module/get-replacement-module';
import { MockModule, resolveMockModule, wrapModule } from '../mock-module/mock-module';
import { resolveValueDeclarations } from '../mock-module/resolve-value-declaration';
import { MockPipe } from '../mock-pipe/mock-pipe';
import helperExtractPropertyDescriptor from '../mock-service/helper.extract-property-descriptor';
import mockProvider from '../mock-service/mock-provider';

import { collectImportedProviders } from './func.collect-imported-providers';
import { collectSharedImports, withSharedImports } from './func.collect-shared-imports';
import { appendKeptProviders, getGutsInputs } from './func.guts-inputs';
import { GutsValues, remapKeptValues, rememberKeptValue, trackProviderList } from './func.guts-values';

type ProviderGroup = { owner?: object; providers: Provider[] };

type Data = ReturnType<typeof getGutsInputs> &
  GutsValues & {
    declarations: any[];
    imports: any[];
    moduleProviders: ProviderGroup[];
    late?: Map<Provider, Provider>;
    nestedProviders: ProviderGroup[];
    ownedImports: Map<object, object | undefined>;
    provided: Set<unknown>;
    providers: any[];
    shared: ReturnType<typeof collectSharedImports>;
    exported: Set<unknown>;
    expose: Set<unknown>;
    owners: Set<unknown>;
    skip: Set<any>;
  };

const skipDef = (def: any, skip: Set<any>, exclude: Set<any>): boolean => {
  if (skip.has(def)) {
    return true;
  }
  skip.add(def);

  return exclude.has(def);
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

// Extra keep targets are outside the ordered module list. Explicit mocks override their providers.
const createMetaHandler = (
  { imports, declarations, provided, exported, expose }: Data,
  def: any,
  fallback: Set<Provider>,
): void => {
  if (isNgDef(def, 'm')) {
    imports.push(def);
  } else if (isNgDef(def, 'c') || isNgDef(def, 'd') || isNgDef(def, 'p')) {
    if (!exported.has(def) && !expose.has(def)) {
      (isStandalone(def) ? imports : declarations).push(def);
    }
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

  for (const owner of data.owners) {
    if (!skip.has(owner) && (!keep.has(owner) || optional.has(owner))) {
      imports.push(owner);
    }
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
  if (data.keptValues.size > 0) {
    remapKeptValues(data);
  }
  if (fallback.size > 0 || data.sharedProviders.length > 0) {
    const { registered, deferred } = collectImportedProviders(imports, fallback, data.resolver.forwardRefs);
    for (const list of data.sharedProviders) {
      shareProviderRecipes(list, registered);
    }
    if (deferred) {
      data.late = new Map();
    }
    appendKeptProviders(selected, fallback, data.keepOrder, data.late);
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

const resolveWrapper = (data: Data, wrapper: NgModuleWithProviders<unknown>) => {
  const source = wrapper.ngModule;
  if (data.keep.has(source)) {
    return wrapper;
  }
  // A replacement supplies its own module providers. The wrapper still follows the caller's choices.
  const replacement = data.optional.get(source);
  return replacement
    ? wrapModule(resolveModuleEntry(wrapper), replacement, wrapper.providers)
    : resolveMockModule(wrapper, data.resolver);
};

const handleModuleWithProviders = (data: Data, def: any, nested: boolean): void => {
  const entry = resolveModuleEntry(def);
  const source = entry.token;
  const keep = data.keep.has(source);
  // A retained sibling can already have excluded the module that the wrapper would use.
  if (data.exclude.has(source) || (!keep && data.resolver.has(source) && !data.resolver.get(source))) {
    return;
  }

  // Read only active wrapper lists. Each occurrence still contributes its providers.
  const original = flatten(getModuleProviders(entry) ?? []);
  // An exclusion belongs to this wrapper even when it removes the provider from the result.
  const tokens = new Set<unknown>([def]);
  const providers: unknown[] = [];
  let ownsValues = false;
  for (const input of original) {
    const provider = data.resolveProvider(input);
    const registration = resolveModuleEntry(provider);
    const { token } = registration;
    tokens.add(token);
    // TestBed replays explicit choices for direct wrappers. Nested providers
    // move to a separate module and global choices do not trigger a replay.
    if (keep && (nested || data.optional.has(token)) && ngMocksUniverse.getResolution(token) === 'mock') {
      resolveProvider(data, provider, providers);
    } else if (includeProvider(data, token)) {
      if (keep && data.keep.has(token) && rememberKeptValue(data, registration)) {
        ownsValues = true;
      }
      providers.push(provider);
    }
  }
  if (data.skip.has(source) && providers.length === 0) {
    return;
  }
  data.skip.add(source);

  // Snapshot getters and give repeated View Engine imports distinct identities.
  const changed =
    ownsValues ||
    source !== entry.module ||
    original.some((provider, index) => provider !== providers[index]) ||
    ['ngModule', 'providers'].some(key => helperExtractPropertyDescriptor(def, key)?.get) ||
    data.imports.indexOf(def) !== -1;
  let wrapper = def;
  if (changed) {
    wrapper = { ngModule: source, providers };
  } else if (
    keep &&
    !nested &&
    (data.expose.size > 0 || hasGutsChanges([def], ngMocksUniverse.config.get('ngMocksDepsResolution'), data.optional))
  ) {
    // Keep choices off the original wrapper but follow later changes to its module.
    wrapper = Object.create(def);
  }
  data.resolver.providerValues.set(source, data.values);
  const resolved = resolveWrapper(data, wrapper);
  if (!nested) {
    if (changed && resolved.providers) {
      trackProviderList(data, resolved.providers);
    }
    // A caller can copy the imports array. Only tag wrappers created for this request.
    if (resolved !== def) {
      data.ownedImports.set(resolved, undefined);
      rememberGutsImport(resolved, data.optional, resolved.ngModule, tokens);
    }
    addImport(data, resolved);
    return;
  }

  // Angular registers a nested wrapper's providers after its imports and before the parent's own providers.
  const imported = { ngModule: resolved.ngModule };
  // Keep choices on a request-owned entry even when callers copy both metadata arrays.
  data.ownedImports.set(imported, undefined);
  rememberGutsImport(imported, data.optional, resolved.ngModule, tokens);
  addImport(data, imported);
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
  // Direct declarations need the same selection as declarations from imports.
  if (!data.resolver.has(def)) {
    data.resolver.set(def, declaration);
  }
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

const resolveProvider = (data: Data, def: any, providers: unknown[] = data.providers): void => {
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
  if (keep && def !== token) {
    rememberKeptValue(data, entry);
  }
  if (providerDef) {
    providers.push(
      def !== token && def !== providerDef && isMultiProvider(entry) ? getMultiMock(entry, providerDef) : providerDef,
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
  } else if (data.shared.has(def)) {
    handleDeclaration(data, def, () => data.resolver.get(def), true);
  } else if (type === 'module-keep' || (type === 'module' && skipDestruction)) {
    handleDeclaration(data, def, MockModule, true);
  } else if (type === 'module') {
    handleDestructuring(data, def, resolve);
  } else if (resolveMap[type]) {
    handleDeclaration(data, def, () => data.resolver.get(def) ?? resolveMap[type](def), isStandalone(def));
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
      const owner = resolveMap[type] && !isStandalone(value) && findReplacementOwner(value, { guts: data });
      if (owner) {
        data.owners.add(owner);
        return;
      }
      def = value;
      data.keep.add(def);
    }
  }
  if (!def) {
    def = proto;
  }

  resolveHandler(data, type, def, skipDestruction);
};

const generateData = (protoKeep: unknown, protoMock: unknown, protoExclude: unknown): Data => {
  return {
    ...getGutsInputs(protoKeep, protoMock, protoExclude),
    declarations: [],
    imports: [],
    moduleProviders: [],
    nestedProviders: [],
    ownedImports: new Map(),
    ownedProviders: [],
    sharedProviders: [],
    keptValues: new Map(),
    values: new Map(),
    provided: new Set(),
    providers: [],
    shared: new Map(),
    exported: new Set(),
    expose: new Set(),
    owners: new Set(),
    skip: new Set(),
  };
};

export default (keep: any, mock: any = null, exclude: any = null): TestModuleMetadata => {
  const data: Data = generateData(keep, mock, exclude);
  const keys = ['ngMocksDepsResolution', 'mockNgDefResolver', 'ngMocksGutsDependencies', 'ngMocksFixtureCaches'];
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

    // This request has its own keep and exclude choices, independent of the current fixture.
    ngMocksUniverse.config.delete('ngMocksFixtureCaches');
    ngMocksUniverse.config.delete('ngMocksGutsDependencies');
    ngMocksUniverse.config.set('mockNgDefResolver', data.resolver);
    data.resolver.resolveDeclaration = resolveValueDeclarations(data.resolver, data.mock);
    for (const def of data.mock) {
      if (!resolutions.has(def)) {
        resolutions.set(def, 'mock');
      }
    }
    data.shared = collectSharedImports(resolutions, data.optional, data);
    withSharedImports(data.shared, data.resolver, data.skip, () => {
      for (const def of data.mock) {
        if (!data.optional.has(def)) {
          resolve(data, def, false);
        }
      }
      // A deeper import can keep its own declarations private. Expose their
      // owner once, after the original import has registered its providers.
      for (const source of data.shared.keys()) {
        if (!data.skip.has(source)) {
          resolve(data, source);
        }
      }
    });
    const metadata = createMeta(data);
    // TestBed can rebuild the selected mocks when the imports also include a real module.
    // Global defaults are discovered by the builder only when a dependency needs them.
    for (const def of data.optional.keys()) {
      resolutions.delete(def);
    }
    rememberGutsImports(metadata, resolutions, data.ownedImports, data.expose, data.late);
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
