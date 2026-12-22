import { NgModule } from '@angular/core';
import { MetadataOverride, TestBed, TestBedStatic } from '@angular/core/testing';

import { addModuleResolutions, getKeptModules } from '../mock/check-guts-cache';

import { Type } from './core.types';
import { readMockOf } from './func.get-source-of-mock';
import { rememberModuleInjector } from './ng-mocks-declaration-factories';
import {
  forwardModuleOverride,
  generatedLists,
  getKeptLists,
  getModuleLists,
  getModuleReplays,
  invalidateModule,
  remapQueuedScope,
  selectedOverride,
  updateModuleLists,
} from './ng-mocks-module-overrides';
import { getGlobalState } from './ng-mocks-universe';

type Override = MetadataOverride<NgModule>;
type Queue = Array<[string, Override]>;
type Apply = TestBedStatic['overrideModule'];

const testBed: typeof TestBed & {
  ngMocksMockDeclarations?: Map<Type<unknown>, Type<unknown>>;
  ngMocksOverrides?: Map<Type<unknown>, { override: Override; lists?: ReturnType<typeof getModuleLists> }>;
} = TestBed;

const getMocks = (source: Type<unknown>, declarations: ReadonlySet<Type<unknown>>) => {
  const mocks = testBed.ngMocksMockDeclarations;
  if (!mocks?.has(source)) {
    return getKeptModules(declarations, source) ?? mocks;
  }
  // A direct import of a kept subclass can carry nested mocks that TestBed has not registered.
  const direct = mocks.get(source);
  const nested = direct && direct !== source && getKeptModules(new Set([direct]), source);
  return nested ? new Map([...nested, ...mocks]) : mocks;
};

// Generated classes and kept module metadata can include earlier TestBed overrides.
export const appliedModuleOverrides = getGlobalState('module:applied', () => new Map<object, number>());

// Metadata may have been built before a TestBed override was queued.
const forwardPending = (
  source: Type<unknown>,
  queue: Queue,
  mocks: Map<Type<unknown>, Type<unknown>>,
  apply: Apply,
) => {
  const selected = mocks.get(source)!;
  const applied = appliedModuleOverrides.get(selected) ?? 0;
  for (let index = applied; index < queue.length; index += 1) {
    forwardModuleOverride(source, queue[index][1], mocks, apply);
  }
  appliedModuleOverrides.set(selected, queue.length);
};

export const replayModuleOverrides = (
  source: Type<unknown>,
  queue: Queue,
  declarations: ReadonlySet<Type<unknown>>,
  apply: Apply,
) => {
  const mocks = getMocks(source, declarations);
  if (!mocks) {
    return;
  }
  let selected = mocks.get(source);
  // An earlier configuration with only real imports has no entry in the mock registry.
  // A nested parent also has no direct TestBed declaration.
  if (!mocks.has(source) && !readMockOf(source)) {
    selected = source;
  }
  if (!selected) {
    return;
  }
  if (selected !== source) {
    forwardPending(source, queue, mocks, apply);
  }
  // A later configuration can add a mock for a previously real import.
  for (const replay of remapQueuedScope(source, selected, queue, mocks)) {
    apply(selected, replay);
  }
};

export const applyModuleOverride = (
  source: Type<unknown>,
  override: Override,
  queues: ReadonlyMap<Type<unknown>, Queue>,
  declarations: ReadonlySet<Type<unknown>>,
  apply: Apply,
) => {
  rememberModuleInjector(source);
  const queue = queues.get(source) ?? [];
  const current = testBed.ngMocksOverrides?.get(source);
  const mocks = getMocks(source, declarations);
  // A direct change to a kept subclass must follow earlier changes to its
  // original module, even before TestBed registers the subclass.
  const original = readMockOf(source);
  const pending = original && queues.get(original);
  if (pending) {
    // The parent can already import a generated child before TestBed sees the module list.
    const imports = new Map(mocks);
    addModuleResolutions(source, imports);
    forwardPending(original, pending, imports.set(original, source), apply);
  }
  const registered = mocks && (!mocks.has(source) || declarations.has(source) || mocks.get(source) === source);
  const lists = current ? current.lists : registered && getKeptLists(source, queue);
  const active = lists && mocks ? selectedOverride(override, mocks) : override;
  const result = apply(source, active);
  if (current && current.override === override) {
    const fields = override.set!;
    const module = getModuleReplays(source, fields, queue, appliedModuleOverrides.get(fields) ?? 0, mocks);
    current.lists = module.lists;
    // Repeated TestBed configurations must remap the latest imports.
    if (module.lists) {
      generatedLists.set(source, module.lists);
    }
    for (const replay of module.replays) {
      apply(source, replay);
    }
    return { result, internal: true };
  }
  forwardModuleOverride(source, override, mocks, apply);
  const selected = mocks?.get(source);
  if (selected) {
    appliedModuleOverrides.set(selected, queue.length + 1);
  }
  if (lists) {
    for (const replay of updateModuleLists(lists, override, active)) {
      apply(source, mocks ? selectedOverride(replay, mocks) : replay);
    }
  }
  invalidateModule(source);
  return { result, internal: false };
};
