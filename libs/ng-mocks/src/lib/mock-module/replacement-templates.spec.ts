import { Component, NgModule } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import { Type } from '../common/core.types';
import { getSourceOfMock } from '../common/func.get-source-of-mock';
import { OverrideTestBed } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';
import funcExtractTokens from '../mock-builder/func.extract-tokens';
import { MockBuilder } from '../mock-builder/mock-builder';

import {
  activateReplacementTemplates,
  refreshReplacementTemplates,
} from './replacement-templates';

/**
 * TestBed can change the owning module before it creates a compiler.
 * Verify that the pending template scope survives until compilation.
 */
describe('replacement templates', () => {
  it('queues the changed module scope before a compiler is available', () => {
    @Component({
      selector: 'page-item',
      standalone: false,
      template: 'original',
    })
    class ItemComponent {}
    @Component({
      selector: 'page-item',
      standalone: false,
      template: 'replacement',
    })
    class ReplacementComponent {
      public replacementComponentPendingTemplate() {}
    }
    @Component({
      selector: 'app-page',
      standalone: false,
      template: '',
    })
    class PageComponent {}
    @NgModule({
      declarations: [ItemComponent, PageComponent],
      exports: [ItemComponent, PageComponent],
    })
    class PageModule {}
    @NgModule({
      imports: [PageModule],
      declarations: [ReplacementComponent],
      exports: [ReplacementComponent],
    })
    class OwnerModule {}

    const metadata = MockBuilder(OwnerModule)
      .replace(ItemComponent, ReplacementComponent)
      .build();
    TestBed.overrideTemplate(
      PageComponent,
      '<page-item></page-item>',
    );
    activateReplacementTemplates(
      funcExtractTokens(metadata.providers).touches,
    );

    // Root TestBed runs on Ivy. Supply the View Engine compiler entry here.
    // The shared data binding and SVG cases exercise both real compilers.
    const bed = getTestBed() as {
      _compiler?: object;
      _createCompilerAndModule?: () => void;
    };
    const compiler = bed._compiler;
    const leaf = ngMocksUniverse.global
      .get('module:replacements')
      .get(ReplacementComponent);
    const modules: Type<unknown>[] = [];
    const delegate = {
      _createCompiledTemplate: (
        _component: { type: { reference: Type<unknown> } },
        module: { type: { reference: Type<unknown> } },
      ) => module,
      _metadataResolver: {
        getNgModuleMetadata: (reference: Type<unknown>) => {
          modules.push(reference);
          return { type: { reference } };
        },
      },
    };
    try {
      bed._compiler = undefined;
      bed._createCompilerAndModule = () => {
        bed._compiler = { _compiler: { _delegate: delegate } };
      };
      const queued: OverrideTestBed = getTestBed();
      refreshReplacementTemplates(queued);
      refreshReplacementTemplates(queued);
      expect(modules.length).toBe(0);
      bed._createCompilerAndModule();
      const page = { type: { reference: PageComponent } };
      const item = { type: { reference: ReplacementComponent } };
      const source = { type: { reference: PageModule } };
      expect(delegate._createCompiledTemplate(page, source)).toBe(
        source,
      );
      expect(delegate._createCompiledTemplate(item, source)).toBe(
        source,
      );
      const selected = delegate._createCompiledTemplate(item, {
        type: { reference: leaf },
      });
      expect(getSourceOfMock(selected.type.reference)).toBe(
        OwnerModule,
      );
      expect(modules).toEqual([selected.type.reference]);
    } finally {
      bed._compiler = compiler;
      delete bed._createCompilerAndModule;
    }
  });
});
