import { DefResolutions } from './core.def-stack';
import { Type } from './core.types';
import funcGetGlobal from './func.get-global';
import { getSourceOfMock } from './func.get-source-of-mock';

type Resolutions = DefResolutions<unknown, unknown>;
type Declarations = Map<unknown, unknown>;
type ModuleScope = WeakMap<Type<unknown>, Resolutions>;

interface ModuleResolutionStore {
  readonly generated: ModuleScope;
  readonly scoped: WeakMap<Declarations, ModuleScope>;
}

// CommonJS and ESM can select the same class and declaration map.
const global = funcGetGlobal();
export const getModuleResolutionStore = (): ModuleResolutionStore =>
  (global.ngMocksModuleResolutions ??= {
    generated: new WeakMap(),
    scoped: new WeakMap(),
  });

// Kept modules and TestBed overrides belong to their declaration map.
export const getModuleResolutionScope = (declarations: Declarations): ModuleScope => {
  const { scoped } = getModuleResolutionStore();
  let scope = scoped.get(declarations);
  if (!scope) {
    scope = new WeakMap();
    scoped.set(declarations, scope);
  }

  return scope;
};

export const getModuleResolutions = (declarations: Declarations, source: Type<unknown>, selected: Type<unknown>) => {
  if (getSourceOfMock(selected) !== source) {
    return undefined;
  }
  const { generated, scoped } = getModuleResolutionStore();
  return scoped.get(declarations)?.get(selected) ?? generated.get(selected);
};
