import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-crawl:element outlet', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [CommonModule] });
  });

  it('includes text inserted beside an element outlet', () => {
    const fixture = MockRender(
      '<div><ng-template #body>text</ng-template>' +
        '<ng-container #group><b [ngTemplateOutlet]="body"></b></ng-container><i>outside</i></div>',
    );
    expect(
      ngMocks.formatText(ngMocks.reveal(fixture, '#group')),
    ).toBe('text');
  });

  it('keeps the inserted sibling inside the container that owns the outlet', () => {
    const fixture = MockRender(
      '<div><ng-template #body><span #inside>yes</span></ng-template>' +
        '<ng-container #group><b [ngTemplateOutlet]="body"></b></ng-container><i #outside>outside</i></div>',
    );
    const group = ngMocks.reveal(fixture, '#group');
    const inside = ngMocks.reveal(fixture, '#inside');

    expect(ngMocks.reveal(group, '#inside', undefined)).toBe(inside);
    expect(
      ngMocks.reveal(group, '#outside', undefined),
    ).toBeUndefined();
    expect(ngMocks.formatText(group)).toBe('yes');
  });
});
