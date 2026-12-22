import * as angularCore from '@angular/core';
import * as platformBrowser from '@angular/platform-browser';

import { noop } from './core.helpers';
import funcGetName from './func.get-name';
import { hasDeclarationMetadata } from './func.get-ng-type';

// Some exports are private or absent on older Angular targets.
const core: Record<string, unknown> = { ...angularCore };
const browser: Record<string, unknown> = { ...platformBrowser };
const frameworkProviders = new Set<unknown>([
  core.Injector,
  core.RendererFactory2,
  browser.ɵDomRendererFactory2,
  browser.EventManager,
  core.Sanitizer,
  browser.DomSanitizer,
  browser.ɵDomSanitizerImpl,
  core.ApplicationInitStatus,
  core.ApplicationRef,
  core.Compiler,
  core.IterableDiffers,
  core.KeyValueDiffers,
  core.PendingTasks,
  core.ɵPendingTasks,
  core.ɵPendingTasksInternal,
  core.ɵAfterRenderManager,
  core.ɵAfterRenderEventManager,
  core.ɵChangeDetectionScheduler,
  core.ɵEffectScheduler,
  core.ɵINJECTOR_SCOPE,
  browser.EVENT_MANAGER_PLUGINS,
  browser.HAMMER_GESTURE_CONFIG,
  core.APP_ID,
  core.DEFAULT_CURRENCY_CODE,
  core.LOCALE_ID,
  core.PLATFORM_ID,
]);
frameworkProviders.delete(undefined);

// Some Angular builds inject an unexported token for the effect scheduler.
// Ask effect for its first dependency once. Stop before Angular schedules any work.
export const registerEffectDependency = (effect?: typeof angularCore.effect): unknown => {
  const stop = new Error('Effect dependency identified');
  let dependency: unknown;
  const injector = {
    get: (token: unknown): never => {
      dependency = token;
      frameworkProviders.add(token);
      throw stop;
    },
  };
  try {
    effect?.(noop, { injector, manualCleanup: true });
  } catch (error) {
    if (error !== stop) {
      throw error;
    }
  }
  return dependency;
};

let effectChecked = false;
let effectDependency: unknown;
export const protectEffectDependency = (): unknown => {
  if (!effectChecked) {
    effectDependency = registerEffectDependency(core.effect as typeof angularCore.effect | undefined);
    effectChecked = true;
  }
  return effectDependency;
};

// Private managers define their own provider. View Engine injectables can also lack ɵfac.
const isPrivateManager = (provide: unknown): boolean =>
  typeof provide === 'function' &&
  'ɵprov' in provide &&
  !('ɵfac' in provide) &&
  !hasDeclarationMetadata(provide) &&
  /^_?(EffectManager|AfterRenderEventManager|AfterRenderImpl)$/.test(funcGetName(provide));

export const isNeverMockProvider = (provide: unknown): boolean =>
  frameworkProviders.has(provide) || isPrivateManager(provide);
