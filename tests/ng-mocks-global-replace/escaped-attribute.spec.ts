import { Component, Input, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'button[items\\$]',
  ['standalone' as never]: false,
  template: 'source {{ items$ }}',
})
class ItemsComponent {
  @Input() public items$ = '';
}

@Component({
  selector: 'button[items\\$]',
  ['standalone' as never]: false,
  template: 'replacement {{ items$ }}',
})
class ItemsReplacementComponent {
  @Input() public items$ = '';

  public itemsReplacementComponentEscapedAttribute() {}
}

@Component({
  selector: 'items-page',
  ['standalone' as never]: false,
  template: '<button [items$]="label"></button>',
})
class PageComponent {
  public label = 'Save';
}

@NgModule({
  declarations: [ItemsComponent, PageComponent],
  exports: [ItemsComponent, PageComponent],
})
class PageModule {}

@NgModule({
  imports: [PageModule],
  declarations: [ItemsReplacementComponent],
  exports: [PageComponent],
})
class OwnerModule {}

/**
 * The selector escapes the dollar sign in items$, but the input binding does not.
 * The page must render the replacement and pass the bound value to its input.
 */
describe('ng-mocks-global-replace:escaped attribute', () => {
  it('makes the replacement visible to a template with the bound input', async () => {
    TestBed.configureTestingModule({ imports: [PageModule] });
    expect(ngMocks.formatText(MockRender(PageComponent))).toBe(
      'source Save',
    );
    TestBed.resetTestingModule();

    await MockBuilder(OwnerModule).replace(
      ItemsComponent,
      ItemsReplacementComponent,
    );
    const fixture = MockRender(PageComponent);
    expect(ngMocks.formatText(fixture)).toBe('replacement Save');
    expect(
      ngMocks.findInstance(fixture, ItemsReplacementComponent).items$,
    ).toBe('Save');
  });
});
