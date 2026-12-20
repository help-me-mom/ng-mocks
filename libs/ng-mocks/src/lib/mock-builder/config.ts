import ngMocksUniverse from '../common/ng-mocks-universe';

import { IMockBuilderConfigKeep } from './types';

// Render settings and root policies have separate cache comparisons.
export const configFlags = [
  'dependency',
  'export',
  'exportAll',
  'shallow',
  'onRoot',
  'precise',
  '__ngMocksMock',
  '__ngMocksExports',
  '__ngMocksKeepModule',
  '__ngMocksUseRecipe',
];

const configKeys = [...configFlags, 'render', 'rootDependencies'];

// Options may come from class getters. Keep absent flags distinct from explicit undefined.
export const snapshotConfig = (source?: object): (Record<string, unknown> & IMockBuilderConfigKeep) | undefined => {
  if (!source) {
    return undefined;
  }
  const result: Record<string, unknown> = {};
  for (const key of configKeys) {
    if (key in source) {
      result[key] = (source as Record<string, unknown>)[key];
    }
  }
  return result;
};

// Resolve only defaults used by this request. A later build gets a fresh snapshot.
export const createConfigDefaults = () => {
  const registered = new Map(ngMocksUniverse.getConfigMock());
  const snapshots = new Map<unknown, ReturnType<typeof snapshotConfig>>();
  return {
    keys: () => registered.keys(),
    get: (def: unknown) => {
      if (registered.has(def) && !snapshots.has(def)) {
        snapshots.set(def, snapshotConfig(registered.get(def)));
      }
      return snapshots.get(def);
    },
  };
};

export type ConfigDefaults = ReturnType<typeof createConfigDefaults>;
