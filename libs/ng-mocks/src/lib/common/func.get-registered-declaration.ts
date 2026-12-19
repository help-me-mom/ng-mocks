import { flatten } from './core.helpers';
import coreReflectModuleResolve from './core.reflect.module-resolve';
import { Type } from './core.types';
import { readMockOf } from './func.get-source-of-mock';
import funcGetType from './func.get-type';
import { isNgDef } from './func.is-ng-def';
import { getComponentAnnotation } from './func.reflect-component-type';
import { getActiveModule, getTemplateMiddleware, templateDeclarations } from './ng-mocks-template-overrides';

// A registered mock has its own TestBed overrides. Follow only public module exports.
export const getRegisteredDeclaration = (
  source: Type<unknown>,
  mocks?: ReadonlyMap<unknown, unknown>,
): Type<unknown> | undefined => {
  if (templateDeclarations.has(source)) {
    return source;
  }
  const queue = [...templateDeclarations];
  let mock: Type<unknown> | undefined;
  const visited = new Set<Type<unknown>>();
  for (let index = 0; index < queue.length; index += 1) {
    const declaration = queue[index];
    if (declaration === source) {
      return source;
    }
    const original = readMockOf(declaration);
    if (original === source) {
      // A generated selector inherits the mock marker. It belongs to its own wrapper.
      if (getTemplateMiddleware(Object.getPrototypeOf(declaration)) === declaration) {
        continue;
      }
      mock = mock || declaration;
      continue;
    }
    // The builder owns its own mock exports. Another configuration can add a separate mock module.
    if (original && mocks?.has(original)) {
      continue;
    }
    // Looking for module exports must leave unrelated JIT components uncompiled.
    if (!visited.has(declaration) && !getComponentAnnotation(declaration) && isNgDef(declaration, 'm')) {
      visited.add(declaration);
      const metadata = getActiveModule(declaration, coreReflectModuleResolve(declaration));
      for (const item of flatten(metadata.exports ?? [])) {
        queue.push(funcGetType(item));
      }
    }
  }
  return mock;
};

export const getRenderDeclaration = (source: Type<unknown>): Type<unknown> =>
  getRegisteredDeclaration(source) ?? source;
