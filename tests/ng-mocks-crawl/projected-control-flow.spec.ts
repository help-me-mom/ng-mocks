import {
  Component,
  ViewChild,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@Component({
  selector: 'control-flow-projection-container',
  standalone: true,
  template:
    '<section><ng-container #group><ng-content></ng-content></ng-container></section>',
})
class ProjectionContainer {}

@Component({
  selector: 'control-flow-projection-host',
  standalone: true,
  template:
    '<ng-template #body><ng-container #inner>@if (true) {<span #inside>yes</span>}</ng-container></ng-template>' +
    '<ng-template #text><ng-container #inner>@if (true) {yes}</ng-container></ng-template>' +
    '<ng-container #outlet></ng-container>',
})
class ProjectionHost {
  @ViewChild('outlet', { read: ViewContainerRef })
  public outlet!: ViewContainerRef;
}

/**
 * An active block contributes its anchor and its content to the projected roots.
 * The inner container must still include the active branch after projection.
 */
describe('ng-mocks-crawl:projected control flow', () => {
  it('finds an element inside a projected conditional view', () => {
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
      const inner = ngMocks.reveal(group, '#inner');
      const span = ngMocks.reveal(group, '#inside');

      expect(ngMocks.reveal(inner, '#inside', null)).toBe(span);
      expect(ngMocks.formatText(inner)).toBe('yes');
      expect(ngMocks.formatText(group)).toBe('yes');
    } finally {
      view.destroy();
    }
  });

  it('keeps raw text in a projected conditional view', () => {
    const fixture = TestBed.createComponent(ProjectionHost);
    fixture.detectChanges();
    const view = ngMocks
      .findTemplateRef(fixture, 'text')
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
