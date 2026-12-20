import { Provider } from '@angular/core';
import { TestBed, TestModuleMetadata } from '@angular/core/testing';

import funcExtractTokens from '../mock-builder/func.extract-tokens';
import getOverrideDef from '../mock-builder/promise/get-override-def';
import { MockProvider } from '../mock-provider/mock-provider';

import coreConfig from './core.config';
import coreDefineProperty from './core.define-property';
import { flatten, getTestBedProviders, readField } from './core.helpers';
import coreReflectMeta from './core.reflect.meta';
import coreReflectProvidedIn from './core.reflect.provided-in';
import { NG_MOCKS_TOUCHES } from './core.tokens';
import { dependencyKeys } from './core.types';
import funcExtractForwardRef, { isForwardReference } from './func.extract-forward-ref';
import { hasDeclarationMetadata } from './func.get-ng-type';
import funcGetType from './func.get-type';
import { isNgDef } from './func.is-ng-def';
import { isNgModuleDefWithProviders } from './func.is-ng-module-def-with-providers';
import { getComponentAnnotation } from './func.reflect-component-type';
import { getToken, rememberTestBedProvider } from './ng-mocks-test-bed-providers';
import ngMocksUniverse from './ng-mocks-universe';

const generateTouches = (moduleDef: Partial<Record<dependencyKeys, any>>, touches: Set<any>, direct = true): void => {
  for (const key of coreConfig.dependencies) {
    for (const entry of moduleDef[key] ? flatten(moduleDef[key]) : []) {
      // Local and module providers can reference a token declared after configuration.
      if (
        key === 'providers' &&
        isForwardReference(direct ? getToken(entry) : entry && typeof entry === 'object' && readField(entry, 'provide'))
      ) {
        continue;
      }
      const item = funcExtractForwardRef(entry);
      const def = funcGetType(item);
      // Remember the resolved token without evaluating a forwarded registration again.
      if (direct && key === 'providers') {
        rememberTestBedProvider(def);
      }
      if (isNgModuleDefWithProviders(item)) {
        generateTouches(item, touches, direct);
      }
      if (touches.has(def)) {
        continue;
      }
      touches.add(def);
      if (typeof def !== 'function' || (!hasDeclarationMetadata(def) && !('ɵmod' in def))) {
        continue;
      }

      let local;
      if (Object.prototype.hasOwnProperty.call(def, '__ngMocksTouches')) {
        local = def.__ngMocksTouches;
      } else {
        const annotation = getComponentAnnotation(def);
        const meta =
          annotation?.templateUrl || annotation?.styleUrl || annotation?.styleUrls?.length
            ? annotation
            : coreReflectMeta(def);
        // Direct dependencies stay complete when a cycle returns to a declaration still being traversed.
        local = meta ? flatten(coreConfig.dependencies.map(key => meta[key] || [])) : [];
        if (Object.isExtensible(def)) {
          coreDefineProperty(def, '__ngMocksTouches', local, false);
        }
      }

      generateTouches({ providers: local }, touches, false);
    }
  }
};

export const defineTouches = (testBed: TestBed, moduleDef: TestModuleMetadata, knownTouches?: Set<any>) => {
  let touches = knownTouches;

  if (!touches && ngMocksUniverse.getDefaults().size > 0) {
    touches = funcExtractTokens(getTestBedProviders(testBed)).touches;
    if (!touches) {
      touches = new Set();
      moduleDef.providers = moduleDef.providers || [];
      moduleDef.providers.push({ provide: NG_MOCKS_TOUCHES, useValue: touches });
    }
    generateTouches(moduleDef, touches);
  }

  return touches;
};

const applyPlatformOverrideDef = (def: any) => {
  const ngModule = funcGetType(def);
  if ((TestBed as any).ngMocksOverrides.has(ngModule)) {
    return;
  }

  const original = coreReflectMeta(ngModule);
  if (!original) {
    return;
  }
  const set = getOverrideDef(original);
  if (set) {
    (TestBed as any).ngMocksOverrides.set(ngModule, { set: original });
    TestBed.overrideModule(ngModule, { set });
  }
};

const applyPlatformOverridesBasedOnDefaults = (
  touches: Set<any>,
  fallbacks: Provider[],
  explicit?: ReadonlyMap<unknown, unknown>,
) => {
  // eslint-disable-next-line unicorn/no-useless-spread -- Default rules may change while TestBed overrides are applied.
  for (const [provide, [config]] of [...ngMocksUniverse.getDefaults()]) {
    if (config !== 'mock') {
      continue;
    }
    const token = isNgDef(provide, 't');
    if (!token && !isNgDef(provide, 'i')) {
      continue;
    }
    if (fallbacks.some(provider => getToken(provider) === provide)) {
      continue;
    }
    // Explicit choices without their own fallback cancel earlier defaults.
    if (explicit?.has(provide)) {
      rememberTestBedProvider(provide);
      continue;
    }
    // MockBuilder also supplies tokens without factories. Keep a fallback while a module provides the token.
    if ((explicit && token && touches.has(provide)) || coreReflectProvidedIn(provide)) {
      fallbacks.push(MockProvider(provide as never));
    }
  }
};

export const applyPlatformOverrides = (
  testBed: TestBed,
  touches: Set<any>,
  fallbacks: Provider[],
  explicit?: ReadonlyMap<unknown, unknown>,
) => {
  // istanbul ignore else
  if ((TestBed as any).ngMocksOverrides) {
    const backup = ngMocksUniverse.touches;
    ngMocksUniverse.touches = touches;
    for (const def of flatten(testBed.ngModule || /* istanbul ignore next */ [])) {
      applyPlatformOverrideDef(def);
    }
    applyPlatformOverridesBasedOnDefaults(touches, fallbacks, explicit);
    ngMocksUniverse.touches = backup;
  }
};
