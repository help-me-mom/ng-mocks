import { CommonModule } from '@angular/common';
import { Component, Input, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Component({
  selector: 'menu-item',
  ['standalone' as never]: false,
  template: 'source',
})
class MenuItemComponent {}

@Component({
  selector: 'menu-group',
  ['standalone' as never]: false,
  template: 'group<menu-item *ngIf="expanded"></menu-item>',
})
class MenuGroupComponent {
  @Input() public expanded = false;
}

@Component({
  selector: 'menu-page',
  ['standalone' as never]: false,
  template: '<menu-group [expanded]="true"></menu-group>',
})
class MenuPageComponent {}

@Component({
  selector: 'menu-item',
  ['standalone' as never]: false,
  template: 'replacement<menu-group></menu-group>',
})
class ItemReplacementComponent {}

@NgModule({
  imports: [CommonModule],
  declarations: [
    MenuItemComponent,
    MenuGroupComponent,
    MenuPageComponent,
  ],
  exports: [MenuItemComponent, MenuGroupComponent, MenuPageComponent],
})
class MenuModule {}

@NgModule({
  imports: [MenuModule],
  declarations: [ItemReplacementComponent],
  exports: [ItemReplacementComponent, MenuPageComponent],
})
class OwnerModule {}

/**
 * A menu group renders a replacement item that uses the same group
 * for a collapsed submenu. Either template could lose the other dependency.
 * Check both groups, a late override that removes the submenu and reuse after reset.
 */
describe('ng-mocks-global-replace:recursive menu', () => {
  it('lets a replacement use the original exported group with a collapsed submenu', () => {
    TestBed.configureTestingModule({ imports: [OwnerModule] });
    const item = TestBed.createComponent(ItemReplacementComponent);
    item.detectChanges();
    expect(ngMocks.formatText(item)).toBe('replacementgroup');
    const page = TestBed.createComponent(MenuPageComponent);
    page.detectChanges();
    expect(ngMocks.formatText(page)).toBe('groupsource');
  });

  it('keeps the exported group visible to the replacement it uses', async () => {
    await MockBuilder(OwnerModule).replace(
      MenuItemComponent,
      ItemReplacementComponent,
    );

    const page = TestBed.createComponent(MenuPageComponent);
    page.detectChanges();
    expect(ngMocks.formatText(page)).toBe('groupreplacementgroup');
    expect(ngMocks.findAll(page, MenuGroupComponent).length).toBe(2);
  });

  it('updates both template scopes after a late override and a reset', () => {
    const metadata = MockBuilder(OwnerModule)
      .replace(MenuItemComponent, ItemReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    TestBed.overrideTemplate(ItemReplacementComponent, 'leaf');
    const leaf = TestBed.createComponent(MenuPageComponent);
    leaf.detectChanges();
    expect(ngMocks.formatText(leaf)).toBe('groupleaf');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(metadata);
    const page = TestBed.createComponent(MenuPageComponent);
    page.detectChanges();
    expect(ngMocks.formatText(page)).toBe('groupreplacementgroup');
  });
});
