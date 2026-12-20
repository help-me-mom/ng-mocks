import {
  Component,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Pipe({ name: 'label', ['standalone' as never]: false })
class SourceLabelPipe implements PipeTransform {
  public transform(value: string) {
    return 'source ' + value;
  }
}

@Pipe({ name: 'label', ['standalone' as never]: false })
class OwnerLabelPipe implements PipeTransform {
  public transform(value: string) {
    return 'owner ' + value;
  }
}

@Component({
  selector: 'nav-entry',
  ['standalone' as never]: false,
  template: 'source',
})
class NavItemComponent {}

@Component({
  selector: 'nav-heading',
  ['standalone' as never]: false,
  template: 'header',
})
class NavHeaderComponent {}

@Component({
  selector: 'nav-items',
  ['standalone' as never]: false,
  template: "{{ 'group' | label }}<nav-entry></nav-entry>",
})
class NavGroupComponent {}

@Component({
  selector: 'nav-page',
  ['standalone' as never]: false,
  template: '<nav-heading></nav-heading>',
})
class NavPageComponent {}

@Component({
  selector: 'nav-entry',
  ['standalone' as never]: false,
  host: { role: 'menuitem' },
  template: 'replacement',
})
class ItemReplacementComponent {}

@Component({
  selector: 'nav-heading',
  ['standalone' as never]: false,
  host: { role: 'heading' },
  template: "{{ 'header' | label }}<nav-items></nav-items>",
})
class HeaderReplacementComponent {}

@NgModule({
  declarations: [
    SourceLabelPipe,
    NavItemComponent,
    NavHeaderComponent,
    NavGroupComponent,
    NavPageComponent,
  ],
  exports: [
    NavItemComponent,
    NavHeaderComponent,
    NavGroupComponent,
    NavPageComponent,
  ],
})
class NavigationModule {}

@NgModule({
  imports: [NavigationModule],
  declarations: [
    OwnerLabelPipe,
    ItemReplacementComponent,
    HeaderReplacementComponent,
  ],
  exports: [
    ItemReplacementComponent,
    HeaderReplacementComponent,
    NavPageComponent,
  ],
})
class OwnerModule {}

/**
 * The menu group and replacement header use different private pipes named label.
 * Combining their template scopes could select the wrong pipe.
 * Check both labels and the replaced menu item with direct and re-exported imports.
 */
describe('ng-mocks-global-replace:private menu pipes', () => {
  it('uses the private pipe of each declaring module', () => {
    TestBed.configureTestingModule({ imports: [OwnerModule] });
    const header = TestBed.createComponent(
      HeaderReplacementComponent,
    );
    header.detectChanges();
    expect(ngMocks.formatText(header)).toBe(
      'owner headersource groupsource',
    );
  });

  it('preserves both private pipes while replacing the header and the item', async () => {
    await MockBuilder(OwnerModule)
      .replace(NavHeaderComponent, HeaderReplacementComponent)
      .replace(NavItemComponent, ItemReplacementComponent);

    const page = TestBed.createComponent(NavPageComponent);
    page.detectChanges();
    expect(ngMocks.formatText(page)).toBe(
      'owner headersource groupreplacement',
    );
  });

  it('keeps the group visible through a re-export of its module', async () => {
    @NgModule({
      imports: [NavigationModule],
      exports: [NavigationModule],
    })
    class SharedNavigationModule {}
    @NgModule({
      imports: [SharedNavigationModule],
      declarations: [
        OwnerLabelPipe,
        ItemReplacementComponent,
        HeaderReplacementComponent,
      ],
      exports: [
        ItemReplacementComponent,
        HeaderReplacementComponent,
        NavPageComponent,
      ],
    })
    class ShellModule {}

    await MockBuilder(ShellModule)
      .replace(NavHeaderComponent, HeaderReplacementComponent)
      .replace(NavItemComponent, ItemReplacementComponent);

    const page = TestBed.createComponent(NavPageComponent);
    page.detectChanges();
    expect(ngMocks.formatText(page)).toBe(
      'owner headersource groupreplacement',
    );
    expect(ngMocks.findAll(page, NavGroupComponent).length).toBe(1);
  });
});
