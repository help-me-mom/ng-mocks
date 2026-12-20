import type { NgModule } from '@angular/core';

import { ModuleEntry } from './func.resolve-module-entry';

interface Selection<K, V> {
  readonly key: K;
  readonly value: V;
  readonly dependencies?: DefResolutions<K, V>;
}

type Step<K, V> = Selection<K, V> | DefResolutions<K, V>;

// Record direct choices in import order. Shared modules retain one copy of their dependencies.
export class DefResolutions<K, V> {
  public readonly steps: Array<Step<K, V>> = [];

  public replay(selections: Map<K, Selection<K, V>>): void {
    const pending: Array<Step<K, V> | { commit: Selection<K, V> }> = [this];
    while (pending.length > 0) {
      const step = pending.pop()!;
      if ('steps' in step) {
        for (let i = step.steps.length - 1; i >= 0; i -= 1) {
          pending.push(step.steps[i]);
        }
      } else if ('commit' in step) {
        selections.set(step.commit.key, step.commit);
      } else {
        const existing = selections.get(step.key);
        // Angular visits an import once. Repeating it must not overwrite a later sibling's providers.
        if (existing && existing.value === step.value) {
          continue;
        }
        if (step.dependencies) {
          pending.push({ commit: step }, step.dependencies);
        } else {
          selections.set(step.key, step);
        }
      }
    }
  }
}

export default class<K, V> {
  public afterImports?: Array<() => void>;
  public rootModule?: NgModule;
  public resolveDeclaration?: (def: K) => V | undefined;
  // Each module and its wrappers share values only within the current resolution.
  public readonly providerValues = new Map<K, Map<object, object>>();
  public readonly moduleEntries = new Map<unknown, ModuleEntry>();
  public readonly dependencyRefs = new Map<unknown, unknown>();
  public readonly nodeAliases: Array<[unknown, unknown]> = [];
  protected readonly live = new Map<K, Selection<K, V>>();
  protected current?: DefResolutions<K, V>;

  public constructor(public readonly forwardRefs = new Map<unknown, unknown>()) {}

  public capture<T>(resolve: () => T): [T, DefResolutions<K, V>] {
    const parent = this.current;
    const resolutions = new DefResolutions<K, V>();
    this.current = resolutions;
    try {
      return [resolve(), resolutions];
    } finally {
      this.current = parent;
    }
  }

  public keys(): IterableIterator<K> {
    return this.live.keys();
  }

  public get size(): number {
    return this.live.size;
  }

  public has(key: K): boolean {
    return this.live.has(key);
  }

  public get(key: K): V | undefined {
    const selection = this.live.get(key);
    if (selection) {
      this.current?.steps.push(selection);
    }

    return selection?.value;
  }

  public set(key: K, value: V, dependencies?: DefResolutions<K, V>): this {
    const selection = { key, value, dependencies: dependencies?.steps.length ? dependencies : undefined };
    this.live.set(key, selection);
    this.current?.steps.push(selection);

    return this;
  }

  public include(resolutions: DefResolutions<K, V>): void {
    if (resolutions.steps.length > 0) {
      this.current?.steps.push(resolutions);
    }
  }

  public merge(resolutions: DefResolutions<K, V>): this {
    resolutions.replay(this.live);
    this.include(resolutions);

    return this;
  }
}
