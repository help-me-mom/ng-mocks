import { CommonModule } from '@angular/common';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-format-text:selection', () => {
  it('formats a selected container and its element independently', () => {
    const fixture = MockRender(
      '<div><ng-container #row>first<span>second</span>last</ng-container></div>',
    );
    const row = ngMocks.reveal(fixture, '#row');
    const cell = ngMocks.find(fixture, 'span');

    expect(ngMocks.formatText([row, cell])).toEqual([
      'firstsecondlast',
      'second',
    ]);
  });

  it('distinguishes a reordered selection from the flat list of children', () => {
    const fixture = MockRender(
      '<div><ng-container #cell><b>second</b></ng-container></div>',
    );
    const children = ngMocks.find(fixture, 'div').childNodes;
    expect(ngMocks.formatText(children).join('')).toBe('second');
    // View Engine and Ivy place the anchor on opposite sides of its content.
    expect(ngMocks.formatText([...children].reverse())).toEqual([
      'second',
      'second',
    ]);
  });

  it('formats a detached anchor after the view is destroyed', () => {
    TestBed.configureTestingModule({ imports: [CommonModule] });
    const fixture = MockRender(
      '<ng-container *ngIf="shown"><ng-container #row></ng-container></ng-container>',
      { shown: true },
    );
    const row = ngMocks.reveal(fixture, '#row');
    fixture.componentInstance.shown = false;
    fixture.detectChanges();
    expect(ngMocks.formatText([row])).toEqual(['']);
  });
});
