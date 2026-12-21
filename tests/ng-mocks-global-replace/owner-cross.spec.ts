import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Component({
  selector: 'menu-entry',
  ['standalone' as never]: false,
  template: 'source',
})
class MenuItemComponent {}

@Component({
  selector: 'menu-header',
  ['standalone' as never]: false,
  template: 'header',
})
class MenuHeaderComponent {}

@Component({
  selector: 'menu-items',
  ['standalone' as never]: false,
  template: '<menu-entry></menu-entry>',
})
class MenuGroupComponent {}

@Component({
  selector: 'menu-screen',
  ['standalone' as never]: false,
  template: '<menu-header></menu-header>',
})
class MenuPageComponent {}

@Component({
  selector: 'menu-entry',
  ['standalone' as never]: false,
  template: 'replacement',
})
class ItemReplacementComponent {
  public itemReplacementComponentMenuEntry() {}
}

@Component({
  selector: 'menu-header',
  ['standalone' as never]: false,
  template: '<menu-items></menu-items>',
})
class HeaderReplacementComponent {
  public headerReplacementComponentMenuHeader() {}
}

@NgModule({
  declarations: [
    MenuItemComponent,
    MenuHeaderComponent,
    MenuGroupComponent,
    MenuPageComponent,
  ],
  exports: [
    MenuItemComponent,
    MenuHeaderComponent,
    MenuGroupComponent,
    MenuPageComponent,
  ],
})
class MenuModule {}

@NgModule({
  imports: [MenuModule],
  declarations: [
    ItemReplacementComponent,
    HeaderReplacementComponent,
  ],
  exports: [
    ItemReplacementComponent,
    HeaderReplacementComponent,
    MenuPageComponent,
  ],
})
class OwnerModule {}

/**
 * Replacing a menu item could hide its enclosing group from a replacement header.
 * The header must retain access to the exported group. The page must render
 * that group once with the replaced item inside it.
 */
describe('ng-mocks-global-replace:shared menu', () => {
  it('lets the replacement header use the group from the imported module', () => {
    TestBed.configureTestingModule({ imports: [OwnerModule] });
    const header = TestBed.createComponent(
      HeaderReplacementComponent,
    );
    header.detectChanges();
    expect(ngMocks.formatText(header)).toBe('source');
  });

  it('keeps an exported group available when its own child is replaced', async () => {
    await MockBuilder(OwnerModule)
      .replace(MenuHeaderComponent, HeaderReplacementComponent)
      .replace(MenuItemComponent, ItemReplacementComponent);

    const page = TestBed.createComponent(MenuPageComponent);
    page.detectChanges();
    expect(ngMocks.formatText(page)).toBe('replacement');
    expect(ngMocks.findAll(page, MenuGroupComponent).length).toBe(1);
  });
});
