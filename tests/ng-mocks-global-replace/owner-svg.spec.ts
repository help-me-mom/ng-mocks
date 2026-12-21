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
 * SVG namespaces could hide a replacement or select it on the wrong anchor.
 * Check both forms of the group name and Angular's match for xlink:href.
 * The title replacement must appear only on the second anchor.
 */
describe('ng-mocks-global-replace:SVG selectors', () => {
  it('matches an explicitly namespaced SVG group and an unprefixed group', async () => {
    @Component({
      selector: 'g[chartLegend]',
      ['standalone' as never]: false,
      template: '<svg:text>Source</svg:text>',
    })
    class LegendComponent {}
    @Component({
      selector: 'g[chartLegend]',
      ['standalone' as never]: false,
      template: '<svg:text>Replacement</svg:text>',
    })
    class LegendReplacementComponent {
      public legendReplacementComponentChartLegend() {}
    }
    @Component({
      selector: 'chart-page',
      ['standalone' as never]: false,
      template: '<svg><svg:g chartLegend></svg:g></svg>',
    })
    class ChartPageComponent {}
    @Component({
      selector: 'chart-panel',
      ['standalone' as never]: false,
      template: '<svg><g chartLegend></g></svg>',
    })
    class ChartPanelComponent {}
    @NgModule({
      declarations: [
        LegendComponent,
        ChartPageComponent,
        ChartPanelComponent,
      ],
      exports: [
        LegendComponent,
        ChartPageComponent,
        ChartPanelComponent,
      ],
    })
    class ChartModule {}
    @NgModule({
      imports: [ChartModule],
      declarations: [LegendReplacementComponent],
      exports: [
        LegendReplacementComponent,
        ChartPageComponent,
        ChartPanelComponent,
      ],
    })
    class ChartOwnerModule {}

    TestBed.configureTestingModule({ imports: [ChartModule] });
    expect(ngMocks.formatText(MockRender(ChartPageComponent))).toBe(
      'Source',
    );
    TestBed.resetTestingModule();
    await MockBuilder(ChartOwnerModule).replace(
      LegendComponent,
      LegendReplacementComponent,
    );
    const fixture = MockRender(
      '<chart-page></chart-page><chart-panel></chart-panel>',
    );
    expect(
      ngMocks.formatText(ngMocks.find(fixture, ChartPageComponent)),
    ).toBe('Replacement');
    expect(
      ngMocks.formatText(ngMocks.find(fixture, ChartPanelComponent)),
    ).toBe('Replacement');
  });

  it('follows Angular when matching a namespaced SVG attribute', async () => {
    @Component({
      selector: 'a[href]',
      ['standalone' as never]: false,
      template: '<svg:text>Source</svg:text>',
    })
    class ChartLinkComponent {
      public chartLinkComponentNamespacedHref() {}
    }
    @Component({
      selector: 'a[href]',
      ['standalone' as never]: false,
      template: '<svg:text>Replacement</svg:text>',
    })
    class ChartLinkReplacementComponent {
      public linkReplacementComponentChartLink() {}
    }
    @Component({
      selector: 'link-page',
      ['standalone' as never]: false,
      template: '<svg><a xlink:href="#legend"></a></svg>',
    })
    class LinkPageComponent {}
    @NgModule({
      declarations: [ChartLinkComponent, LinkPageComponent],
      exports: [ChartLinkComponent, LinkPageComponent],
    })
    class ChartLinkModule {}
    @NgModule({
      imports: [ChartLinkModule],
      declarations: [ChartLinkReplacementComponent],
      exports: [ChartLinkReplacementComponent, LinkPageComponent],
    })
    class ChartLinkOwnerModule {}

    TestBed.configureTestingModule({ imports: [ChartLinkModule] });
    // View Engine matches the local attribute. Ivy skips namespaced attributes.
    const ivy = (
      LinkPageComponent as typeof LinkPageComponent & {
        ɵcmp?: object;
      }
    ).ɵcmp;
    expect(ngMocks.formatText(MockRender(LinkPageComponent))).toBe(
      ivy ? '' : 'Source',
    );
    TestBed.resetTestingModule();
    await MockBuilder(ChartLinkOwnerModule).replace(
      ChartLinkComponent,
      ChartLinkReplacementComponent,
    );
    expect(ngMocks.formatText(MockRender(LinkPageComponent))).toBe(
      ivy ? '' : 'Replacement',
    );
  });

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
