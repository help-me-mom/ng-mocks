import {
  Component,
  EventEmitter,
  Input,
  NgModule,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

/**
 * Missing a selector match can hide a replacement from the source template.
 * A false match can also make the replacement depend on itself.
 * Check SVG names, bindings, decoded attributes and selector alternatives.
 * Text examples and similar element names must stay outside the match.
 */
describe('ng-mocks-global-replace:owner selectors', () => {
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
    class LinkComponent {}
    @Component({
      selector: 'a[href]',
      ['standalone' as never]: false,
      template: '<svg:text>Replacement</svg:text>',
    })
    class LinkReplacementComponent {
      public linkReplacementComponentChartLink() {}
    }
    @Component({
      selector: 'link-page',
      ['standalone' as never]: false,
      template: '<svg><a xlink:href="#legend"></a></svg>',
    })
    class LinkPageComponent {}
    @NgModule({
      declarations: [LinkComponent, LinkPageComponent],
      exports: [LinkComponent, LinkPageComponent],
    })
    class ChartLinkModule {}
    @NgModule({
      imports: [ChartLinkModule],
      declarations: [LinkReplacementComponent],
      exports: [LinkReplacementComponent, LinkPageComponent],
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
      LinkComponent,
      LinkReplacementComponent,
    );
    expect(ngMocks.formatText(MockRender(LinkPageComponent))).toBe(
      ivy ? '' : 'Replacement',
    );
  });

  it('matches the output of a two-way binding when selecting a replacement', async () => {
    @Component({
      selector: 'button[activeChange]',
      ['standalone' as never]: false,
      template: 'source',
    })
    class ToggleComponent {
      @Input() public active = false;
      @Output() public activeChange = new EventEmitter<boolean>();
    }
    @Component({
      selector: 'button[activeChange]',
      ['standalone' as never]: false,
      template: 'replacement',
    })
    class ToggleReplacementComponent {
      @Input() public active = false;
      @Output() public activeChange = new EventEmitter<boolean>();

      public toggleReplacementComponentToggleOutput() {}
    }
    @Component({
      selector: 'toggle-page',
      ['standalone' as never]: false,
      template: '<button [(active)]="enabled"></button>',
    })
    class PageComponent {
      public enabled = true;
    }
    @NgModule({
      declarations: [ToggleComponent, PageComponent],
      exports: [ToggleComponent, PageComponent],
    })
    class ToggleModule {}
    @NgModule({
      imports: [ToggleModule],
      declarations: [ToggleReplacementComponent],
      exports: [ToggleReplacementComponent, PageComponent],
    })
    class OwnerModule {}

    TestBed.configureTestingModule({ imports: [ToggleModule] });
    const control = MockRender(PageComponent);
    const source = ngMocks.findInstance(control, ToggleComponent);
    expect(source.active).toBe(true);
    source.activeChange.emit(false);
    expect(control.point.componentInstance.enabled).toBe(false);
    TestBed.resetTestingModule();
    await MockBuilder(OwnerModule).replace(
      ToggleComponent,
      ToggleReplacementComponent,
    );
    const fixture = MockRender(PageComponent);
    const replacement = ngMocks.findInstance(
      fixture,
      ToggleReplacementComponent,
    );
    expect(replacement.active).toBe(true);
    replacement.activeChange.emit(false);
    expect(fixture.point.componentInstance.enabled).toBe(false);
  });

  it('compares selector values with the decoded attribute', async () => {
    @Component({
      selector: 'button[title="Save & close"]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class EditComponent {}
    @Component({
      selector: 'edit-options',
      ['standalone' as never]: false,
      template: 'Options',
    })
    class EditOptionsComponent {}
    @Component({
      selector: 'button[title="Save & close"]',
      ['standalone' as never]: false,
      template: '<edit-options></edit-options>',
    })
    class EditReplacementComponent {
      public editReplacementComponentDecodedTitle() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template: '<button title="Save &amp; close"></button>',
    })
    class EditPageComponent {}
    @NgModule({
      declarations: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
      exports: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
    })
    class EncodedModule {}
    @NgModule({
      imports: [EncodedModule],
      declarations: [EditReplacementComponent],
      exports: [EditReplacementComponent, EditPageComponent],
    })
    class EncodedOwnerModule {}

    TestBed.configureTestingModule({ imports: [EncodedModule] });
    const control = MockRender(EditPageComponent);
    expect(ngMocks.formatText(control)).toBe('original');
    TestBed.resetTestingModule();
    await MockBuilder(EncodedOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    const fixture = MockRender(EditPageComponent);
    expect(ngMocks.formatText(fixture)).toBe('Options');
    expect(
      ngMocks.findInstances(fixture, EditReplacementComponent).length,
    ).toBe(1);
  });

  it('treats a button example inside a textarea as text', async () => {
    @Component({
      selector: 'button[edit]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class EditComponent {}
    @Component({
      selector: 'edit-options',
      ['standalone' as never]: false,
      template: '<textarea><button edit>Options</button></textarea>',
    })
    class EditOptionsComponent {}
    @Component({
      selector: 'button[edit]',
      ['standalone' as never]: false,
      template: '<edit-options></edit-options>',
    })
    class EditReplacementComponent {
      public editReplacementComponentTextarea() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template: '<button edit></button>',
    })
    class EditPageComponent {}
    @NgModule({
      declarations: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
      exports: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
    })
    class TextareaModule {}
    @NgModule({
      imports: [TextareaModule],
      declarations: [EditReplacementComponent],
      exports: [EditReplacementComponent, EditPageComponent],
    })
    class TextareaOwnerModule {}

    TestBed.configureTestingModule({ imports: [TextareaModule] });
    const control = MockRender(EditOptionsComponent);
    expect(
      ngMocks.find<HTMLTextAreaElement>(control, 'textarea')
        .nativeElement.value,
    ).toBe('<button edit>Options</button>');
    expect(ngMocks.findInstances(EditComponent)).toEqual([]);
    TestBed.resetTestingModule();
    await MockBuilder(TextareaOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    const fixture = MockRender(EditPageComponent);
    const options = ngMocks.find(fixture, EditOptionsComponent);
    expect(
      ngMocks.find<HTMLTextAreaElement>(options, 'textarea')
        .nativeElement.value,
    ).toBe('<button edit>Options</button>');
    expect(
      ngMocks.findInstances(fixture, EditReplacementComponent).length,
    ).toBe(1);
  });

  it('keeps literal markup available while matching active buttons after the preview', async () => {
    @Component({
      selector: 'button[edit]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class EditComponent {}
    @Component({
      selector: 'edit-options',
      ['standalone' as never]: false,
      template:
        '<div ngNonBindable><div></div><button edit>Options</button></div>',
    })
    class EditOptionsComponent {}
    @Component({
      selector: 'button[edit]',
      ['standalone' as never]: false,
      template: '<edit-options></edit-options>',
    })
    class EditReplacementComponent {
      public editReplacementComponentNonBindable() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template:
        '<div ngNonBindable><span>Preview</span></div><button edit ngNonBindable></button>',
    })
    class EditPageComponent {}
    @NgModule({
      declarations: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
      exports: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
    })
    class EditModule {}
    @NgModule({
      imports: [EditModule],
      declarations: [EditReplacementComponent],
      exports: [EditReplacementComponent, EditPageComponent],
    })
    class EditOwnerModule {}

    TestBed.configureTestingModule({ imports: [EditModule] });
    expect(ngMocks.formatText(MockRender(EditOptionsComponent))).toBe(
      'Options',
    );
    expect(ngMocks.findInstances(EditComponent)).toEqual([]);
    TestBed.resetTestingModule();
    await MockBuilder(EditOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    const fixture = MockRender(EditPageComponent);
    expect(
      ngMocks.formatText(
        ngMocks.find(fixture, EditReplacementComponent),
      ),
    ).toBe('Options');
    expect(
      ngMocks.findInstances(fixture, EditReplacementComponent).length,
    ).toBe(1);
  });

  it('matches output bindings on a replacement used by the source', async () => {
    @Component({
      selector: 'button[uploaded]',
      ['standalone' as never]: false,
      template: 'source',
    })
    class UploadButtonComponent {
      @Output() public uploaded = new EventEmitter<void>();
    }
    @Component({
      selector: 'button[uploaded]',
      ['standalone' as never]: false,
      template: 'replacement',
    })
    class UploadButtonReplacementComponent {
      @Output() public uploaded = new EventEmitter<void>();

      public uploadButtonReplacementComponentUploadOutput() {}
    }
    @Component({
      selector: 'upload-host',
      ['standalone' as never]: false,
      template: '<button (uploaded)="done = true"></button>',
    })
    class UploadHostComponent {
      public done = false;
    }
    @NgModule({
      declarations: [UploadButtonComponent, UploadHostComponent],
      exports: [UploadButtonComponent, UploadHostComponent],
    })
    class UploadButtonModule {}
    @NgModule({
      imports: [UploadButtonModule],
      declarations: [UploadButtonReplacementComponent],
      exports: [UploadHostComponent],
    })
    class UploadButtonOwnerModule {}
    TestBed.configureTestingModule({ imports: [UploadButtonModule] });
    expect(ngMocks.formatText(MockRender(UploadHostComponent))).toBe(
      'source',
    );
    TestBed.resetTestingModule();
    await MockBuilder(UploadButtonOwnerModule).replace(
      UploadButtonComponent,
      UploadButtonReplacementComponent,
    );
    const fixture = MockRender(UploadHostComponent);
    expect(ngMocks.formatText(fixture)).toBe('replacement');
    ngMocks
      .findInstance(fixture, UploadButtonReplacementComponent)
      .uploaded.emit();
    expect(fixture.point.componentInstance.done).toBe(true);
  });

  it('lets a replacement render an empty component used as a host', async () => {
    @Component({
      selector: 'file-icon',
      ['standalone' as never]: false,
      template: '',
      host: { title: 'file' },
    })
    class FileIconComponent {}
    @Component({
      selector: 'file-item',
      ['standalone' as never]: false,
      template: 'source',
    })
    class FileItemComponent {}
    @Component({
      selector: 'file-item',
      ['standalone' as never]: false,
      template: '<file-icon></file-icon>',
    })
    class FileReplacementComponent {
      public fileReplacementComponentFileItem() {}
    }
    @NgModule({
      declarations: [FileItemComponent, FileIconComponent],
      exports: [FileItemComponent, FileIconComponent],
    })
    class FileModule {}
    @NgModule({
      imports: [FileModule],
      declarations: [FileReplacementComponent],
      exports: [FileReplacementComponent],
    })
    class FileOwnerModule {}
    await MockBuilder(FileOwnerModule).replace(
      FileItemComponent,
      FileReplacementComponent,
    );
    const fixture = MockRender(FileReplacementComponent);
    expect(
      ngMocks.find(fixture, 'file-icon').nativeElement.title,
    ).toBe('file');
  });

  it('lets a selectorless replacement render a public component', async () => {
    @Component({ ['standalone' as never]: false, template: 'source' })
    class PageComponent {}
    @Component({
      selector: 'page-title',
      ['standalone' as never]: false,
      template: 'title',
    })
    class PageTitleComponent {}
    @Component({
      ['standalone' as never]: false,
      template: '<page-title></page-title>',
    })
    class PageReplacementComponent {
      public pageReplacementComponentSelectorlessPage() {}
    }
    @NgModule({
      declarations: [PageComponent, PageTitleComponent],
      exports: [PageComponent, PageTitleComponent],
    })
    class PageModule {}
    @NgModule({
      imports: [PageModule],
      declarations: [PageReplacementComponent],
      exports: [PageReplacementComponent],
    })
    class PageOwnerModule {}
    await MockBuilder(PageOwnerModule).exclude(PageComponent);
    const control = TestBed.createComponent(PageReplacementComponent);
    control.detectChanges();
    expect(ngMocks.formatText(control)).toBe('title');
    TestBed.resetTestingModule();
    await MockBuilder(PageOwnerModule).replace(
      PageComponent,
      PageReplacementComponent,
    );
    const fixture = TestBed.createComponent(PageReplacementComponent);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('title');
  });

  it('shares one replacement for two class selectors', async () => {
    @Component({
      selector: 'button.action',
      ['standalone' as never]: false,
      template: 'action',
    })
    class ActionComponent {}
    @Component({
      selector: 'a.route',
      ['standalone' as never]: false,
      template: 'route',
    })
    class RouteComponent {}
    @Component({
      selector: 'button.action,a.route',
      ['standalone' as never]: false,
      template: 'replacement',
    })
    class ActionReplacementComponent {}
    @Component({
      selector: 'action-page',
      ['standalone' as never]: false,
      template:
        "<!-- controls --><button class='primary action'></button><a class=route></a>",
    })
    class ActionsComponent {}
    @NgModule({
      declarations: [
        ActionComponent,
        RouteComponent,
        ActionsComponent,
      ],
      exports: [ActionComponent, RouteComponent, ActionsComponent],
    })
    class ActionsModule {}
    @NgModule({
      imports: [ActionsModule],
      declarations: [ActionReplacementComponent],
      exports: [ActionsComponent],
    })
    class ActionOwnerModule {}
    TestBed.configureTestingModule({ imports: [ActionsModule] });
    const control = MockRender(ActionsComponent);
    expect(ngMocks.formatText(ngMocks.find(control, 'button'))).toBe(
      'action',
    );
    expect(ngMocks.formatText(ngMocks.find(control, 'a'))).toBe(
      'route',
    );
    TestBed.resetTestingModule();
    await MockBuilder(ActionOwnerModule)
      .replace(ActionComponent, ActionReplacementComponent)
      .replace(RouteComponent, ActionReplacementComponent);
    const fixture = MockRender(ActionsComponent);
    expect(ngMocks.formatText(ngMocks.find(fixture, 'button'))).toBe(
      'replacement',
    );
    expect(ngMocks.formatText(ngMocks.find(fixture, 'a'))).toBe(
      'replacement',
    );
  });

  it('keeps the final attribute on a self-closing input', async () => {
    @Component({
      selector: 'input[customControl]',
      ['standalone' as never]: false,
      template: '',
    })
    class InputComponent {}
    @Component({
      selector: 'input[customControl]',
      ['standalone' as never]: false,
      template: '',
      host: { title: 'replacement' },
    })
    class InputReplacementComponent {}
    @Component({
      selector: 'input-page',
      ['standalone' as never]: false,
      template: '<input customControl/>',
    })
    class InputPageComponent {}
    @NgModule({
      declarations: [InputComponent, InputPageComponent],
      exports: [InputComponent, InputPageComponent],
    })
    class InputModule {}
    @NgModule({
      imports: [InputModule],
      declarations: [InputReplacementComponent],
      exports: [InputPageComponent],
    })
    class InputOwnerModule {}
    TestBed.configureTestingModule({ imports: [InputModule] });
    const control = MockRender(InputPageComponent);
    expect(
      ngMocks.findInstance(control, InputComponent) instanceof
        InputComponent,
    ).toBe(true);
    TestBed.resetTestingModule();
    await MockBuilder(InputOwnerModule).replace(
      InputComponent,
      InputReplacementComponent,
    );
    const fixture = MockRender(InputPageComponent);
    expect(
      ngMocks.findInstance(
        fixture,
        InputReplacementComponent,
      ) instanceof InputReplacementComponent,
    ).toBe(true);
    expect(ngMocks.find(fixture, 'input').nativeElement.title).toBe(
      'replacement',
    );
  });

  it('distinguishes an element from another component with the same prefix', async () => {
    @Component({
      selector: 'order-row',
      ['standalone' as never]: false,
      template: 'original',
    })
    class OrderRowComponent {}
    @Component({
      selector: 'order-row-icon',
      ['standalone' as never]: false,
      template: 'USD',
    })
    class OrderRowIconComponent {}
    @Component({
      selector: 'price-badge',
      ['standalone' as never]: false,
      template: '<order-row-icon></order-row-icon>',
    })
    class PriceBadgeComponent {}
    @Component({
      selector: 'order-row',
      ['standalone' as never]: false,
      template: '<price-badge></price-badge>',
    })
    class OrderReplacementComponent {
      public orderReplacementComponentRowPrefix() {}
    }
    @NgModule({
      declarations: [
        OrderRowComponent,
        OrderRowIconComponent,
        PriceBadgeComponent,
      ],
      exports: [OrderRowComponent, PriceBadgeComponent],
    })
    class OrderModule {}
    @NgModule({
      imports: [OrderModule],
      declarations: [OrderReplacementComponent],
      exports: [OrderReplacementComponent],
    })
    class OrderOwnerModule {}
    await MockBuilder(OrderOwnerModule).exclude(OrderRowComponent);
    expect(
      ngMocks.formatText(MockRender(OrderReplacementComponent)),
    ).toBe('USD');
    TestBed.resetTestingModule();
    await MockBuilder(OrderOwnerModule).replace(
      OrderRowComponent,
      OrderReplacementComponent,
    );
    const fixture = MockRender(OrderReplacementComponent);
    expect(ngMocks.formatText(fixture)).toBe('USD');
    expect(
      ngMocks.findInstance(fixture, OrderRowIconComponent) instanceof
        OrderRowIconComponent,
    ).toBe(true);
  });

  it('distinguishes a button with the selected attribute from a plain button', async () => {
    @Component({
      selector: 'button[yt-upload]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class UploadComponent {}
    @Component({
      selector: 'upload-options',
      ['standalone' as never]: false,
      template: '<button>Options</button>',
    })
    class OptionsComponent {}
    @Component({
      selector: 'button[yt-upload]',
      ['standalone' as never]: false,
      template: '<upload-options></upload-options>',
    })
    class UploadReplacementComponent {
      public uploadReplacementComponentUploadAttribute() {}
    }
    @Component({
      selector: 'upload-page',
      ['standalone' as never]: false,
      template: '<button yt-upload></button>',
    })
    class UploadPageComponent {}
    @NgModule({
      declarations: [
        UploadComponent,
        OptionsComponent,
        UploadPageComponent,
      ],
      exports: [
        UploadComponent,
        OptionsComponent,
        UploadPageComponent,
      ],
    })
    class UploadModule {}
    @NgModule({
      imports: [UploadModule],
      declarations: [UploadReplacementComponent],
      exports: [UploadReplacementComponent, UploadPageComponent],
    })
    class UploadOwnerModule {}
    TestBed.configureTestingModule({ imports: [UploadModule] });
    expect(ngMocks.formatText(MockRender(UploadPageComponent))).toBe(
      'original',
    );
    TestBed.resetTestingModule();
    await MockBuilder(UploadOwnerModule).replace(
      UploadComponent,
      UploadReplacementComponent,
    );
    const fixture = MockRender(UploadPageComponent);
    expect(ngMocks.formatText(fixture)).toBe('Options');
    expect(
      ngMocks.findInstance(fixture, OptionsComponent) instanceof
        OptionsComponent,
    ).toBe(true);
  });
});
