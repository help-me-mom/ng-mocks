import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'a[href]',
  ['standalone' as never]: false,
  template: '<svg:text>Original</svg:text>',
})
class LinkComponent {}
@Component({
  selector: 'a[href]',
  ['standalone' as never]: false,
  template: '<svg:text>Link</svg:text>',
  host: { role: 'link' },
})
class LinkReplacementComponent {}
@Component({
  selector: 'a[title]',
  ['standalone' as never]: false,
  template: '<svg:text>Title</svg:text>',
})
class TitleComponent {}
@Component({
  selector: 'a[title]',
  ['standalone' as never]: false,
  template: '<svg:text>Caption</svg:text>',
  host: { role: 'note' },
})
class TitleReplacementComponent {}
@Component({
  selector: 'chart-links',
  ['standalone' as never]: false,
  template:
    '<svg><a xlink:href="#legend"></a><a title="key"></a></svg>',
})
class LinksComponent {}

@NgModule({
  declarations: [LinkComponent, TitleComponent, LinksComponent],
  exports: [LinkComponent, TitleComponent, LinksComponent],
})
class LinksModule {}

@NgModule({
  imports: [LinksModule],
  declarations: [LinkReplacementComponent, TitleReplacementComponent],
  exports: [LinksComponent],
})
class LinksOwnerModule {}

/**
 * Two SVG anchors share a tag but use different selector attributes.
 * Check Angular's match for xlink:href and verify that the title
 * replacement appears only on the second anchor.
 */
describe('ng-mocks-global-replace:SVG links', () => {
  it('distinguishes xlink:href from title for two replacements on the same element type', async () => {
    TestBed.configureTestingModule({ imports: [LinksModule] });
    const native = ngMocks.findAll(MockRender(LinksComponent), 'a');
    const links = ngMocks.findInstances(
      native[0],
      LinkComponent,
    ).length;
    expect(
      ngMocks.findInstances(native[0], TitleComponent).length,
    ).toBe(0);
    expect(
      ngMocks.findInstances(native[1], TitleComponent).length,
    ).toBe(1);

    TestBed.resetTestingModule();
    await MockBuilder(LinksOwnerModule)
      .replace(LinkComponent, LinkReplacementComponent)
      .replace(TitleComponent, TitleReplacementComponent);
    const anchors = ngMocks.findAll(MockRender(LinksComponent), 'a');
    expect(
      ngMocks.findInstances(anchors[0], LinkReplacementComponent)
        .length,
    ).toBe(links);
    expect(
      ngMocks.findInstances(anchors[0], TitleReplacementComponent)
        .length,
    ).toBe(0);
    expect(
      ngMocks.findInstances(anchors[1], TitleReplacementComponent)
        .length,
    ).toBe(1);
    expect(
      ngMocks.findInstances(anchors[1], LinkReplacementComponent)
        .length,
    ).toBe(0);
  });
});
