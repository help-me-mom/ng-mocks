import { generatePipeTemplate } from '../mock-render/func.generate-template';

import { Type } from './core.types';
import type { OverrideTestBed } from './ng-mocks-template-overrides';
import { getGlobalState } from './ng-mocks-universe';

interface PipeWrappers {
  name: string;
  resolveName: (pipe: Type<unknown>) => string;
  wrappers: Set<Type<unknown>>;
}

const pipeWrappers = getGlobalState('template:pipeWrappers', () => new Map<Type<unknown>, PipeWrappers>());

export const getPipeWrappers = (pipe: Type<unknown>, resolveName: PipeWrappers['resolveName']): Set<Type<unknown>> => {
  let entry = pipeWrappers.get(pipe);
  if (!entry) {
    entry = { name: resolveName(pipe), resolveName, wrappers: new Set() };
    pipeWrappers.set(pipe, entry);
  }
  return entry.wrappers;
};

// A later declaration or import can select a different pipe after TestBed has queued a rename.
// View Engine compiles every registered wrapper, including unused factories.
export const refreshPipeWrappers = (instance: OverrideTestBed): void => {
  for (const [pipe, entry] of pipeWrappers) {
    const name = entry.resolveName(pipe);
    if (name && name !== entry.name) {
      const template = generatePipeTemplate(name);
      for (const wrapper of entry.wrappers) {
        instance.ngMocksTemplateOverrides!.overrideComponent.call(instance, wrapper, { set: { template } });
      }
      entry.name = name;
    }
  }
};

export const resetPipeWrappers = () => pipeWrappers.clear();
