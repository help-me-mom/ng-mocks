import { Component, DebugElement, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import coreDefineProperty from './core.define-property';
import { getRegisteredDeclaration } from './func.get-registered-declaration';
import { templateDeclarations } from './ng-mocks-template-overrides';

@Component({ selector: 'compiled-lookup-host', template: '' })
class Host {}

/**
 * The root compiler emits JIT metadata. Supply the precompiled view
 * shapes used by the Material and PrimeNG compiled-imports suites.
 * Lookup must leave lazy dependencies alone once a view exists.
 */
describe('getRegisteredDeclaration:compiled views', () => {
  it('uses the live injector once for two lazy imports', () => {
    @NgModule({})
    class PrivateModule {}
    let reads = 0;
    let lookups = 0;
    class CompiledHost {
      public static readonly ɵcmp = {
        standalone: true,
        tView: {},
        hostDirectives: [
          () => {
            reads += 1;
            return [];
          },
        ],
        dependencies: () => {
          reads += 1;
          return [PrivateModule];
        },
      };
    }
    class OtherHost extends CompiledHost {}
    const previous = TestBed.createComponent(Host);
    previous.destroy();
    const live = TestBed.createComponent(Host);
    const environment = {
      injectorDefTypes: new Set([PrivateModule]),
    };
    coreDefineProperty(live.debugElement, 'injector', {
      get: () => {
        lookups += 1;
        return environment;
      },
    });
    templateDeclarations.add(CompiledHost);
    templateDeclarations.add(OtherHost);
    try {
      expect(getRegisteredDeclaration(PrivateModule)).toBe(
        PrivateModule,
      );
      expect(lookups).toBe(1);
      expect(reads).toBe(0);
    } finally {
      templateDeclarations.delete(CompiledHost);
      templateDeclarations.delete(OtherHost);
    }
  });

  it('skips native children and empty slots before an outlet', () => {
    class Page {
      public static readonly ɵcmp = { standalone: true };
    }
    const fixture = TestBed.createComponent(Host);
    const native = new DebugElement(document.createElement('span'));
    const outlet = new DebugElement(document.createElement('div'));
    coreDefineProperty(native, 'injector', {});
    coreDefineProperty(outlet, 'injector', {
      _tNode: { directiveStart: 0, directiveEnd: 2 },
      _lView: [null, { data: [undefined, { type: Page }] }],
      get: () => undefined,
    });
    fixture.debugElement.queryAll = predicate =>
      [native, outlet].filter(predicate);

    expect(getRegisteredDeclaration(Page, 'active')).toBe(Page);
  });
});
