import { Type } from '../common/core.types';
import type { OverrideTestBed } from '../common/ng-mocks-template-overrides';
import { beforeCompilation } from '../common/ng-mocks-test-bed-providers';
import ngMocksUniverse, { getGlobalState } from '../common/ng-mocks-universe';

interface SharedTarget {
  sources: Set<unknown>;
  module?: Type<unknown>;
  owner?: Type<unknown>;
}

interface ReplacementScope {
  selected: Map<unknown, SharedTarget>;
  components: Map<Type<unknown>, SharedTarget>;
}

const scopes = new WeakMap<object, ReplacementScope>();

// Index local and global replacements only once per resolution.
export const getReplacementScope = () => {
  const resolver = ngMocksUniverse.config.get('mockNgDefResolver');
  const existing = scopes.get(resolver);
  if (existing) {
    return existing;
  }
  const scope: ReplacementScope = { selected: new Map(), components: new Map() };
  const add = (source: unknown, selected: unknown) => {
    const target = scope.selected.get(selected) ?? { sources: new Set() };
    target.sources.add(source);
    scope.selected.set(selected, target);
  };
  const local = ngMocksUniverse.config.get('ngMocksDepsResolution');
  for (const [source, mode] of local ?? []) {
    if (mode === 'replace') {
      add(source, ngMocksUniverse.getBuildDeclaration(source));
    }
  }
  for (const [source, [mode, selected]] of ngMocksUniverse.getDefaults()) {
    if (mode === 'replace' && !local?.has(source)) {
      add(source, selected);
    }
  }
  scopes.set(resolver, scope);
  return scope;
};

// A shared declaration lives in a leaf module to avoid an import cycle.
// Compile its template in the declaring module's scope. Angular then resolves
// private pipes, re-exports and recursive templates just as in the original.
const templates = getGlobalState('module:templateScopes', () => ({
  requests: new WeakMap<object, ReplacementScope>(),
  active: new Set<ReplacementScope>(),
  queued: false,
}));

export const rememberReplacementTemplates = (request: object, source?: Type<unknown>) => {
  const scope = scopes.get(ngMocksUniverse.config.get('mockNgDefResolver'));
  if (!scope?.components.size) {
    return;
  }
  if (source && source !== request) {
    for (const target of scope.components.values()) {
      if (target.owner === source) {
        target.owner = request as Type<unknown>;
      }
    }
  }
  if (source !== request) {
    templates.requests.set(request, scope);
  }
};

export const activateReplacementTemplates = (request?: object) => {
  const scope = request && templates.requests.get(request);
  if (scope) {
    templates.active.add(scope);
  }
};

export const resetReplacementTemplates = () => {
  templates.active.clear();
  templates.queued = false;
};

interface CompileMetadata {
  type: { reference: Type<unknown> };
}

interface ViewCompiler {
  _metadataResolver: { getNgModuleMetadata: (type: Type<unknown>) => CompileMetadata };
  _createCompiledTemplate: (component: CompileMetadata, module: CompileMetadata) => unknown;
}

// View Engine creates a fresh compiler for each TestBed. Select the owner
// only while compiling the component declared in its generated leaf.
const applyViewScopes = (compiler: ViewCompiler) => {
  const compile = compiler._createCompiledTemplate;
  compiler._createCompiledTemplate = (component, module) => {
    for (const scope of templates.active) {
      const target = scope.components.get(component.type.reference);
      if (target?.module === module.type.reference) {
        module = compiler._metadataResolver.getNgModuleMetadata(target.owner!);
        break;
      }
    }
    return compile.call(compiler, component, module);
  };
};

export const refreshReplacementTemplates = (instance: OverrideTestBed) => {
  if (templates.active.size === 0 || templates.queued) {
    return;
  }
  const registered = instance._compiler?.componentToModuleScope;
  if (!registered) {
    // TestBed can accept several configurations before it creates the compiler.
    templates.queued = true;
    beforeCompilation(() => {
      templates.queued = false;
      const bed = instance as { _compiler?: { _compiler?: { _delegate?: ViewCompiler } } };
      const compiler = bed._compiler?._compiler?._delegate;
      if (compiler?._createCompiledTemplate) {
        applyViewScopes(compiler);
      }
    }, 'after');
    return;
  }
  for (const scope of templates.active) {
    for (const [component, target] of scope.components) {
      // Preserve explicit overrides that use the testing module's scope.
      if (registered.get(component) === target.module) {
        registered.set(component, target.owner);
      }
    }
  }
};
