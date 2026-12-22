import { CommonModule } from '@angular/common';
import {
  Component,
  ComponentFactoryResolver,
  Directive,
  ViewContainerRef,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'factory-projection-container',
  template:
    '<section><ng-container #group><ng-content></ng-content></ng-container></section>',
})
class ProjectionContainer {}

@Directive({ selector: '[projectionOutlet]' })
class ProjectionOutlet {
  public constructor(
    public readonly container: ViewContainerRef,
    public readonly resolver: ComponentFactoryResolver,
  ) {}
}

/**
 * A component factory can project the root nodes of a separately created view.
 * The slot must expose both the template reference and the rendered text.
 */
describe('ng-mocks-crawl:factory projection', () => {
  beforeEach(() =>
    MockBuilder(ProjectionContainer)
      .keep(ProjectionOutlet)
      .keep(CommonModule),
  );

  it('includes template nodes supplied to a component factory', () => {
    const fixture = MockRender(
      '<ng-template #body><span #inside>yes</span></ng-template><ng-container projectionOutlet></ng-container>',
    );
    const outlet = ngMocks.findInstance(fixture, ProjectionOutlet);
    const factory = outlet.resolver.resolveComponentFactory(
      ProjectionContainer,
    );
    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      const ref = outlet.container.createComponent(
        factory,
        undefined,
        undefined,
        [view.rootNodes],
      );
      ref.changeDetectorRef.detectChanges();
      expect(ref.location.nativeElement.textContent).toBe('yes');

      const group = ngMocks.reveal(fixture, '#group');
      const inside = ngMocks.reveal(group, '#inside', null);
      expect(inside && inside.nativeNode).toBe(view.rootNodes[0]);
      expect(ngMocks.formatText(group)).toBe('yes');
    } finally {
      // The outlet owns the component. The test owns this separate view.
      view.destroy();
    }
  });

  it('preserves the parent of a child projected with its container', () => {
    const fixture = MockRender(
      '<ng-template #body><ng-container #inner><span #inside>yes</span></ng-container></ng-template>' +
        '<ng-container projectionOutlet></ng-container>',
    );
    const outlet = ngMocks.findInstance(fixture, ProjectionOutlet);
    const factory = outlet.resolver.resolveComponentFactory(
      ProjectionContainer,
    );
    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      const ref = outlet.container.createComponent(
        factory,
        undefined,
        undefined,
        [view.rootNodes],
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

  it('keeps raw text in a projected container', () => {
    const fixture = MockRender(
      '<ng-template #body><ng-container #inner>yes</ng-container></ng-template><ng-container projectionOutlet></ng-container>',
    );
    const outlet = ngMocks.findInstance(fixture, ProjectionOutlet);
    const factory = outlet.resolver.resolveComponentFactory(
      ProjectionContainer,
    );
    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      const ref = outlet.container.createComponent(
        factory,
        undefined,
        undefined,
        [view.rootNodes],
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

  it('preserves the outlet of a view inserted before projection', () => {
    const fixture = MockRender(
      '<ng-template #detail><span #inside>yes</span></ng-template>' +
        '<ng-template #body><ng-container #inner [ngTemplateOutlet]="detail"></ng-container></ng-template>' +
        '<ng-container projectionOutlet></ng-container>',
    );
    const outlet = ngMocks.findInstance(fixture, ProjectionOutlet);
    const factory = outlet.resolver.resolveComponentFactory(
      ProjectionContainer,
    );
    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      // The factory receives both the outlet and its active template.
      view.detectChanges();
      const ref = outlet.container.createComponent(
        factory,
        undefined,
        undefined,
        [view.rootNodes],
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

  it('keeps the text of an active outlet in a projected view', () => {
    const fixture = MockRender(
      '<ng-template #detail>yes</ng-template>' +
        '<ng-template #body><ng-container #inner [ngTemplateOutlet]="detail"></ng-container></ng-template>' +
        '<ng-container projectionOutlet></ng-container>',
    );
    const outlet = ngMocks.findInstance(fixture, ProjectionOutlet);
    const factory = outlet.resolver.resolveComponentFactory(
      ProjectionContainer,
    );
    const view = ngMocks
      .findTemplateRef(fixture, 'body')
      .createEmbeddedView({});
    try {
      view.detectChanges();
      const ref = outlet.container.createComponent(
        factory,
        undefined,
        undefined,
        [view.rootNodes],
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
