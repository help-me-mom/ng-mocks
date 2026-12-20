import { Component, Directive, NgModule, ValueProvider } from '@angular/core';
import { MetadataOverride } from '@angular/core/testing';

import coreReflectMeta from '../../common/core.reflect.meta';
import { NG_MOCKS_OVERRIDES } from '../../common/core.tokens';
import { Type } from '../../common/core.types';
import { isNgDef } from '../../common/func.is-ng-def';
import ngMocksUniverse, { getDeclarationConfig } from '../../common/ng-mocks-universe';
import { resolveHostParents } from '../../resolve/collect-declarations';

import getOverrideDef from './get-override-def';
import skipOverride from './skip-override';
import { restoreDeclaration, withActiveDeclaration } from './with-active-declaration';

type Definition = NgModule & Pick<Directive, 'hostDirectives'>;
type Overrides = Map<Type<any>, [MetadataOverride<any>, MetadataOverride<any>]>;

// Remap dependencies added by TestBed alongside the original registrations.
const getOriginal = (source: Type<unknown>, value: Type<unknown>) => {
  const meta = coreReflectMeta(value);
  return source === value && (isNgDef(value, 'c') || isNgDef(value, 'd')) ? withActiveDeclaration(value, meta) : meta;
};

// Angular prepends hosts from the base class. Change them where they were
// declared and recompile the derived definitions without adding a second copy.
const getDeclarationOverride = (
  parents: ReturnType<typeof resolveHostParents>,
  original: Definition,
  overrides: Overrides,
): Definition | undefined => {
  const hostParent = parents.shift();
  if (!hostParent) {
    return getOverrideDef(original);
  }

  const { type: parent, inheritedAnnotation } = hostParent;
  const base = { hostDirectives: hostParent.hosts };
  const inherited = restoreDeclaration(parent, base, getDeclarationOverride(parents, base, overrides));
  if (inherited && !overrides.has(parent)) {
    overrides.set(parent, [{ set: inherited }, { set: base }]);
  }

  // Keep explicit TestBed additions. Even an empty local list must override
  // the inherited annotation when other metadata changes.
  if (inheritedAnnotation && original.hostDirectives) {
    const local = { hostDirectives: original.hostDirectives.filter(host => inheritedAnnotation.indexOf(host) === -1) };
    return { ...local, ...getOverrideDef({ ...original, ...local }) };
  }

  return getOverrideDef(original) ?? (inherited ? {} : undefined);
};

const overrideKept = (type: Type<unknown>, original: Component & NgModule, overrides: Overrides) => {
  const override = getDeclarationOverride(resolveHostParents(type, true), original, overrides);
  return isNgDef(type, 'c') || isNgDef(type, 'd') ? restoreDeclaration(type, original, override) : override;
};

export default (replaceDef: Set<any>, defValue: Map<any, any>): ValueProvider => {
  const overrides: Overrides = new Map();
  // eslint-disable-next-line unicorn/no-useless-spread -- getOverrideDef can add dependencies to the touches set.
  for (const proto of [...ngMocksUniverse.touches]) {
    const source: any = proto;
    const value = ngMocksUniverse.getBuildDeclaration(source) || source;
    const kept = source === value && ngMocksUniverse.configInstance.get(source)?.__ngMocksOverride;
    if (!kept && skipOverride(replaceDef, defValue, source, value)) {
      continue;
    }

    const original = getOriginal(source, value);
    const selected = kept || getDeclarationConfig(source)?.__ngMocksMock === value;
    const override =
      selected && original
        ? ngMocksUniverse.configInstance.get(source).__ngMocksOverride
        : original && source === value
          ? overrideKept(value, original, overrides)
          : getOverrideDef(original);
    if (!override) {
      continue;
    }

    // We need to delete standalone, because Angular was too lazy to check whether it has been really changed.
    const patchedOriginal: Partial<typeof original> = {};
    for (const key of Object.keys(override)) {
      patchedOriginal[key] = original[key];
    }

    overrides.set(value, [{ set: override }, { set: patchedOriginal }]);
  }

  return {
    provide: NG_MOCKS_OVERRIDES,
    useValue: overrides,
  };
};
