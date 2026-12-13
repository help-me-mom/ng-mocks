import { Directive } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import coreDefineProperty from '../common/core.define-property';
import { resolveTemplateOverride } from '../common/ng-mocks-template-overrides';

import resolveHostDirectives from './resolve-host-directives';

@Directive({ standalone: true })
class Host {}

@Directive({ standalone: true, hostDirectives: [Host] })
class Owner {}

describe('resolve-host-directives', () => {
  it('uses the declared hosts when TestBed has no Ivy compiler', () => {
    const testBed = getTestBed() as unknown as { _compiler: unknown };
    const compiler = testBed._compiler;
    try {
      testBed._compiler = null;
      expect(resolveHostDirectives(Owner)).toEqual([Host]);
    } finally {
      testBed._compiler = compiler;
    }
  });

  it('keeps a pending host override separate when the compiler exposes no saved definitions', () => {
    TestBed.overrideDirective(Owner, { set: { hostDirectives: [] } });
    const testBed = getTestBed() as unknown as {
      _compiler: { resolvers: unknown };
    };
    const compiler = testBed._compiler;
    try {
      testBed._compiler = { resolvers: compiler.resolvers };
      expect(
        resolveTemplateOverride(Owner, false, true),
      ).toBeUndefined();
      expect(resolveHostDirectives(Owner)).toEqual([]);
    } finally {
      testBed._compiler = compiler;
    }
  });

  it('clears local hosts when the override has no Angular annotation', () => {
    class CompiledOwner {}
    // ng-mocks can reflect this metadata by name. TestBed needs an actual decorator.
    coreDefineProperty(CompiledOwner, '__annotations__', [
      { ngMetadataName: 'Directive', hostDirectives: [Host] },
    ]);
    TestBed.overrideDirective(CompiledOwner, {
      set: { hostDirectives: [] },
    });
    expect(resolveHostDirectives(CompiledOwner)).toEqual([]);
  });
});
