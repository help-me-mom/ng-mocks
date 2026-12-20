import { Component, NgModule } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import { getSourceOfMock } from '../common/func.get-source-of-mock';
import { OverrideTestBed } from '../common/ng-mocks-template-overrides';
import ngMocksUniverse from '../common/ng-mocks-universe';
import { MockBuilder } from '../mock-builder/mock-builder';

import { refreshReplacementTemplates } from './replacement-templates';

@Component({
  selector: 'scope-entry',
  standalone: false,
  template: 'source',
})
class ItemComponent {}
@Component({
  selector: 'scope-entry',
  standalone: false,
  template: '<menu-label></menu-label>',
  host: { role: 'menuitem' },
})
class ReplacementComponent {}
@Component({
  selector: 'menu-label',
  standalone: false,
  template: 'label',
})
class LabelComponent {}
@NgModule({ declarations: [ItemComponent], exports: [ItemComponent] })
class ItemModule {}
@NgModule({
  imports: [ItemModule],
  declarations: [ReplacementComponent, LabelComponent],
  exports: [ReplacementComponent],
})
class OwnerModule {}

/**
 * A replacement can lose access to a private dependency of its owner.
 * Use the owner's template scope and leave compilers without the legacy
 * template hook unchanged.
 */
describe('replacement compiler', () => {
  it('leaves a compiler without the View Engine template hook intact', () => {
    TestBed.configureTestingModule(
      MockBuilder(OwnerModule)
        .replace(ItemComponent, ReplacementComponent)
        .build(),
    );
    const bed = getTestBed() as {
      _compiler?: object;
      _createCompilerAndModule?: () => typeof OwnerModule;
    };
    const compiler = bed._compiler;
    const create = () => OwnerModule;
    try {
      // Only a legacy compiler with a template delegate can change the scope.
      const instance: OverrideTestBed = getTestBed();
      bed._createCompilerAndModule = create;
      bed._compiler = undefined;
      refreshReplacementTemplates(instance);
      expect(bed._createCompilerAndModule()).toBe(OwnerModule);
      expect(bed._createCompilerAndModule).toBe(create);
      bed._compiler = {};
      refreshReplacementTemplates(instance);
      expect(bed._createCompilerAndModule()).toBe(OwnerModule);
      expect(bed._compiler).toEqual({});
    } finally {
      bed._compiler = compiler;
      delete bed._createCompilerAndModule;
    }
  });

  it('uses the owner scope of a private label for the shared component', () => {
    const metadata = MockBuilder(OwnerModule)
      .replace(ItemComponent, ReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    const bed: OverrideTestBed = getTestBed();
    const scopes = bed._compiler!.componentToModuleScope!;
    const active: Set<{
      components: Map<
        unknown,
        { owner: typeof OwnerModule; module: typeof OwnerModule }
      >;
    }> = ngMocksUniverse.global.get('module:templateScopes').active;
    expect(active.size).toBe(1);
    for (const scope of active) {
      const target = scope.components.get(ReplacementComponent)!;
      expect(getSourceOfMock(target.owner).name).toBe(
        OwnerModule.name,
      );
      expect(target.owner.name).toBe(
        (scopes.get(LabelComponent) as typeof OwnerModule).name,
      );
      expect(scopes.get(ReplacementComponent)).toBe(target.owner);
      expect(scopes.get(LabelComponent)).toBe(target.owner);
      expect(target.module).not.toBe(target.owner);
      expect(scopes.get(ReplacementComponent)).not.toBe(
        target.module,
      );
    }
    expect(scopes.get(LabelComponent)).toBeDefined();
    expect(scopes.get(ReplacementComponent)).toBe(
      scopes.get(LabelComponent),
    );
    const fixture = TestBed.createComponent(ReplacementComponent);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toBe('label');
  });
});
