import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'scope-content',
  ['standalone' as never]: false,
  template: 'source',
})
class ContentComponent {}

@Component({
  selector: 'scope-page',
  ['standalone' as never]: false,
  template: '<scope-content></scope-content>',
})
class PageComponent {}

@Component({
  selector: 'scope-content',
  ['standalone' as never]: false,
  template: '<private-label></private-label>',
  host: { role: 'note' },
})
class ContentReplacementComponent {}

@Component({
  selector: 'private-label',
  ['standalone' as never]: false,
  host: { 'data-owner': 'testing-module-scope' },
  template: 'owner',
})
class LabelComponent {}

@Component({
  selector: 'test-label',
  ['standalone' as never]: false,
  template: 'test',
})
class TestLabelComponent {}

@NgModule({
  declarations: [ContentComponent, PageComponent],
  exports: [ContentComponent, PageComponent],
})
class PageModule {}

@NgModule({
  imports: [PageModule],
  declarations: [ContentReplacementComponent, LabelComponent],
  exports: [PageComponent],
})
class OwnerModule {}

/**
 * Restoring the declaring module's scope could undo overrideTemplateUsingTestingModule.
 * The replacement must render the label added to TestBed later and omit
 * the private label from its original template.
 */
describe('ng-mocks-global-replace:testing module scope', () => {
  it('keeps an explicit testing module template on the replacement', () => {
    const metadata = MockBuilder(OwnerModule)
      .replace(ContentComponent, ContentReplacementComponent)
      .build();
    TestBed.overrideTemplateUsingTestingModule(
      ContentReplacementComponent,
      '<test-label></test-label>',
    );
    TestBed.configureTestingModule(metadata);
    TestBed.configureTestingModule({
      declarations: [TestLabelComponent],
    });
    const page = MockRender(PageComponent);
    expect(ngMocks.formatText(page)).toBe('test');
    expect(
      ngMocks.findInstances(page, TestLabelComponent).length,
    ).toBe(1);
    expect(ngMocks.findInstances(page, LabelComponent).length).toBe(
      0,
    );
  });
});
