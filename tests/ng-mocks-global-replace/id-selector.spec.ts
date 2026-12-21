import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'button#save',
  ['standalone' as never]: false,
  template: 'source',
})
class SaveComponent {}

@Component({
  selector: 'button#save',
  ['standalone' as never]: false,
  template: 'replacement',
})
class SaveReplacementComponent {
  public saveReplacementComponentSaveButton() {}
}

@Component({
  selector: 'save-page',
  ['standalone' as never]: false,
  template:
    '<button id="cancel"></button><button id="save"></button>',
})
class PageComponent {}

@NgModule({
  declarations: [SaveComponent, PageComponent],
  exports: [SaveComponent, PageComponent],
})
class PageModule {}

@NgModule({
  imports: [PageModule],
  declarations: [SaveReplacementComponent],
  exports: [PageComponent],
})
class OwnerModule {}

/**
 * A selector such as button#save can be missed when the template uses id="save".
 * Compare the original and replaced page and check which button hosts the component.
 */
describe('ng-mocks-global-replace:id selector', () => {
  it('makes the replacement visible to a template that uses the matching ID', async () => {
    TestBed.configureTestingModule({ imports: [PageModule] });
    expect(ngMocks.formatText(MockRender(PageComponent))).toBe(
      'source',
    );
    TestBed.resetTestingModule();

    await MockBuilder(OwnerModule).replace(
      SaveComponent,
      SaveReplacementComponent,
    );
    const fixture = MockRender(PageComponent);
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    expect(
      ngMocks.find(fixture, SaveReplacementComponent).nativeElement
        .id,
    ).toBe('save');
  });
});
