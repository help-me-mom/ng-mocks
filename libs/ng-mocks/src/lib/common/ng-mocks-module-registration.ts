import { NgModule } from '@angular/core';
import { MetadataOverride, TestBed, TestBedStatic } from '@angular/core/testing';

import { getKeptModules } from '../mock/check-guts-cache';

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

// Each generated class can already include some of the overrides in the current TestBed.
export const appliedModuleOverrides = getGlobalState('module:applied', () => new Map<Type<unknown>, number>());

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
  const applied = appliedModuleOverrides.get(selected) ?? 0;
  if (selected !== source) {
    // Metadata may have been built before a TestBed override was queued.
    for (let index = applied; index < queue.length; index += 1) {
      forwardModuleOverride(source, queue[index][1], mocks, apply);
    }
  }
  // A later configuration can add a mock for a previously real import.
  const set = remapQueuedScope(source, selected, queue, mocks);
  if (set) {
    apply(selected, { set });
  }
  appliedModuleOverrides.set(selected, queue.length);
};

export const applyModuleOverride = (
  source: Type<unknown>,
  override: Override,
  queue: Queue,
  declarations: ReadonlySet<Type<unknown>>,
  apply: Apply,
) => {
  rememberModuleInjector(source);
  const current = testBed.ngMocksOverrides?.get(source);
  const mocks = getMocks(source, declarations);
  const registered = mocks && (!mocks.has(source) || declarations.has(source) || mocks.get(source) === source);
  const lists = current ? current.lists : registered && getKeptLists(source, queue);
  const active = lists && mocks ? selectedOverride(override, mocks) : override;
  const result = apply(source, active);
  if (current && current.override === override) {
    const module = getModuleReplays(source, override.set!, queue);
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
  const set = lists && updateModuleLists(lists, override, active);
  if (set) {
    apply(source, mocks ? selectedOverride({ set }, mocks) : { set });
  }
  invalidateModule(source);
  return { result, internal: false };
};
