import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Type } from '../../common/core.types';
import { getDeclarationChanges, queuedEntries } from '../../common/ng-mocks-override-queue';
import { resolveTemplateOverride } from '../../common/ng-mocks-template-overrides';
import collectDeclarations from '../../resolve/collect-declarations';

type SavedComponent = { set: Component };
const testBed: typeof TestBed & { ngMocksOverrides?: Map<Type<unknown>, SavedComponent> } = TestBed;

const lists = ['imports', 'providers', 'viewProviders', 'hostDirectives'] as const;

// Rebuild only the caller's dependency lists. View Engine queues changes
// until compilation. Ivy's resolver includes the previous generated mock.
export const withActiveDeclaration = (type: Type<unknown>, metadata: Component): Component => {
  const history = getDeclarationChanges(type);
  if (!history) {
    return metadata;
  }
  const { component, changes, generated } = history;
  const active: Component | null | undefined = resolveTemplateOverride(type, component);
  if (active && !generated) {
    return {
      ...metadata,
      imports: active.imports,
      providers: active.providers,
      viewProviders: active.viewProviders,
      hostDirectives: active.hostDirectives,
    };
  }

  // Reflection includes the hosts of the generated override. Start with
  // the local annotation so Angular can prepend inherited hosts itself.
  const declared = collectDeclarations(type);
  const original: Component = declared.Component || declared.Directive;
  if (changes.length === 0) {
    return { ...metadata, hostDirectives: original.hostDirectives };
  }
  const comparison = active ? 'references' : /* istanbul ignore next: View Engine */ 'values';
  return {
    ...metadata,
    imports: queuedEntries(metadata, changes, 'imports', comparison),
    providers: queuedEntries(metadata, changes, 'providers', comparison),
    viewProviders: queuedEntries(metadata, changes, 'viewProviders', comparison),
    hostDirectives: queuedEntries(original, changes, 'hostDirectives', comparison),
  };
};

// When the new selection is real, getOverrideDef can omit the list.
// Replace the earlier mock even when no other metadata has changed.
export const restoreDeclaration = (type: Type<unknown>, original: Component, override?: NgModule) => {
  const previous = testBed.ngMocksOverrides?.get(type);
  if (!previous) {
    return override;
  }
  let result = override;
  for (const field of lists) {
    if (field in previous.set && field in original && !(override && field in override)) {
      result = { ...result, [field]: original[field] };
    }
  }
  return result;
};
