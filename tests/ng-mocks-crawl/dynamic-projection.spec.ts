import { CommonModule } from '@angular/common';
import {
  Component,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@Component({
  selector: 'dynamic-projection-container',
  ['standalone' as never]: false,
  template:
    '<section><ng-container #group><ng-content></ng-content></ng-container></section>',
})
class ProjectionContainer {}

@Component({
  selector: 'dynamic-projection-host',
  ['standalone' as never]: false,
  template: '<ng-container #outlet></ng-container>',
})
class ProjectionHost {
  @ViewChild('outlet', { read: ViewContainerRef })
  public outlet!: ViewContainerRef;
}

/**
 * Dynamic creation passes native nodes to a slot without a declaring template.
 * A scoped text lookup must include those nodes inside the slot's container.
 */
describe('ng-mocks-crawl:dynamic projection', () => {
  it('includes text supplied when a component is created', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost, ProjectionContainer],
    });
    const fixture = TestBed.createComponent(ProjectionHost);
    fixture.detectChanges();

    // Angular receives native nodes instead of a template for this slot.
    const ref = fixture.componentInstance.outlet.createComponent(
      ProjectionContainer,
      {
        projectableNodes: [[document.createTextNode('yes')]],
      },
    );
    ref.changeDetectorRef.detectChanges();
    expect(ref.location.nativeElement.textContent).toBe('yes');
    expect(
      ngMocks.formatText(ngMocks.reveal(fixture, '#group')),
    ).toBe('yes');
  });

  it('keeps the inner container when its entire view is projected', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost, ProjectionContainer],
    });
    TestBed.overrideTemplate(
      ProjectionHost,
      '<ng-template #body><ng-container #inner><span #inside>yes</span></ng-container></ng-template>' +
        '<ng-container #outlet></ng-container>',
    );
    const fixture = TestBed.createComponent(ProjectionHost);
    fixture.detectChanges();

    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      // The root nodes include both the inner container and its children.
      const ref = fixture.componentInstance.outlet.createComponent(
        ProjectionContainer,
        {
          projectableNodes: [view.rootNodes],
        },
      );
      ref.changeDetectorRef.detectChanges();
      const group = ngMocks.reveal(fixture, '#group');
      const inner = ngMocks.reveal(group, '#inner');
      const span = ngMocks.reveal(group, '#inside');

      expect(ngMocks.reveal(inner, '#inside', null)).toBe(span);
      expect(ngMocks.formatText(inner)).toBe('yes');
      expect(ngMocks.formatText(group)).toBe('yes');
      ngMocks.crawl(span, (_, parent) => {
        expect(parent).toBe(inner);
        return true;
      });
    } finally {
      view.destroy();
    }
  });

  it('keeps projected text inside the container that declared it', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost, ProjectionContainer],
    });
    TestBed.overrideTemplate(
      ProjectionHost,
      '<ng-template #body><ng-container #inner>yes</ng-container></ng-template><ng-container #outlet></ng-container>',
    );
    const fixture = TestBed.createComponent(ProjectionHost);
    fixture.detectChanges();

    // Text has no enclosing span to identify its parent.
    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      const ref = fixture.componentInstance.outlet.createComponent(
        ProjectionContainer,
        {
          projectableNodes: [view.rootNodes],
        },
      );
      ref.changeDetectorRef.detectChanges();
      const group = ngMocks.reveal(fixture, '#group');
      expect(
        ngMocks.formatText(ngMocks.reveal(group, '#inner')),
      ).toBe('yes');
      expect(ngMocks.formatText(group)).toBe('yes');
    } finally {
      view.destroy();
    }
  });

  it('keeps an active template with its projected outlet', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost, ProjectionContainer],
      imports: [CommonModule],
    });
    TestBed.overrideTemplate(
      ProjectionHost,
      '<ng-template #detail><span #inside>yes</span></ng-template>' +
        '<ng-template #body><ng-container #inner [ngTemplateOutlet]="detail"></ng-container></ng-template>' +
        '<ng-container #outlet></ng-container>',
    );
    const fixture = TestBed.createComponent(ProjectionHost);
    fixture.detectChanges();

    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      // Create the detail view before Angular collects the roots for projection.
      view.detectChanges();
      const ref = fixture.componentInstance.outlet.createComponent(
        ProjectionContainer,
        {
          projectableNodes: [view.rootNodes],
        },
      );
      ref.changeDetectorRef.detectChanges();
      const group = ngMocks.reveal(fixture, '#group');
      const inner = ngMocks.reveal(group, '#inner');
      const span = ngMocks.reveal(group, '#inside');

      expect(ngMocks.reveal(inner, '#inside', null)).toBe(span);
      expect(ngMocks.formatText(inner)).toBe('yes');
      expect(ngMocks.formatText(group)).toBe('yes');
      ngMocks.crawl(span, (_, parent) => {
        expect(parent).toBe(inner);
        return true;
      });
    } finally {
      view.destroy();
    }
  });

  it('keeps text from an active template with its projected outlet', () => {
    TestBed.configureTestingModule({
      declarations: [ProjectionHost, ProjectionContainer],
      imports: [CommonModule],
    });
    TestBed.overrideTemplate(
      ProjectionHost,
      '<ng-template #detail>yes</ng-template>' +
        '<ng-template #body><ng-container #inner [ngTemplateOutlet]="detail"></ng-container></ng-template>' +
        '<ng-container #outlet></ng-container>',
    );
    const fixture = TestBed.createComponent(ProjectionHost);
    fixture.detectChanges();

    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      view.detectChanges();
      const ref = fixture.componentInstance.outlet.createComponent(
        ProjectionContainer,
        {
          projectableNodes: [view.rootNodes],
        },
      );
      ref.changeDetectorRef.detectChanges();
      const group = ngMocks.reveal(fixture, '#group');
      expect(
        ngMocks.formatText(ngMocks.reveal(group, '#inner')),
      ).toBe('yes');
      expect(ngMocks.formatText(group)).toBe('yes');
    } finally {
      view.destroy();
    }
  });
});
