import { DebugNode } from '@angular/core';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-crawl:control-flow', () => {
  it('finds repeated containers and keeps their text separate', () => {
    const fixture = MockRender(
      '<div>@for (item of items; track item) {<ng-container #row>{{ item }}</ng-container>}</div>',
      { items: ['one', 'two', 'three'] },
    );
    const rows = ngMocks.revealAll(fixture, '#row');
    expect(rows.length).toBe(3);
    expect(ngMocks.formatText(rows)).toEqual(['one', 'two', 'three']);
  });

  it('keeps plain text inside its conditional view', () => {
    const fixture = MockRender(
      '<div>before@if (show) {}<ng-container #group>@if (show) {yes} @else {no}</ng-container>after</div>',
      { show: true },
    );
    const group = ngMocks.reveal(fixture, '#group');
    expect(ngMocks.formatText(group)).toBe('yes');

    fixture.componentInstance.show = false;
    fixture.detectChanges();
    expect(ngMocks.formatHtml(group)).toBe('no');
  });

  it('keeps text in a nested container inside an active block', () => {
    const fixture = MockRender(
      '<div>@if (show) {before<ng-container #inner>inside</ng-container>after}</div>',
      { show: true },
    );
    const inner = ngMocks.reveal(fixture, '#inner');
    expect(ngMocks.formatText(inner)).toBe('inside');
  });

  it('keeps the active @if view inside its container', () => {
    const fixture = MockRender(
      `<div>
        <ng-container #group>
          @if (show) {<span #inside>yes</span>}
        </ng-container>
        <span>outside</span>
      </div>`,
      { show: true },
    );
    const group = ngMocks.reveal(fixture, '#group');
    const inside = ngMocks.find(fixture, 'span');
    expect(ngMocks.reveal(group, '#inside', null)).toBe(inside);
    expect(ngMocks.formatHtml(group)).toBe('<span>yes</span>');

    fixture.componentInstance.show = false;
    fixture.detectChanges();
    expect(ngMocks.reveal(group, '#inside', null)).toBeNull();
    expect(ngMocks.formatText(group)).toBe('');

    // The container survives while Angular creates a new embedded view.
    fixture.componentInstance.show = true;
    fixture.detectChanges();
    const restored = ngMocks.find(fixture, 'span');
    expect(restored).not.toBe(inside);
    expect(ngMocks.reveal(group, '#inside', null)).toBe(restored);
    expect(ngMocks.formatText(group)).toBe('yes');
  });

  it('keeps repeated templates in their own @for block', () => {
    const fixture = MockRender(
      `<div>
        @for (group of groups; track group) {
          <ng-container #list>
            @for (item of group; track item) {
              <span>{{ item }}</span>
              <ng-template #body></ng-template>
            }
          </ng-container>
        }
      </div>`,
      { groups: [['one', 'two'], ['three']] },
    );
    const [first, second] = ngMocks.revealAll(fixture, '#list');
    const bodies = ngMocks.revealAll(fixture, '#body');
    expect(bodies.length).toBe(3);

    // The lists share a DOM parent and the same template definition.
    const rows: DebugNode[] = [];
    ngMocks.crawl(first, node => {
      if (node.nativeNode.nodeName === 'SPAN') {
        rows.push(node);
      }
    });
    expect(ngMocks.formatText(rows)).toEqual(['one', 'two']);
    expect(ngMocks.formatText(second)).toBe('three');

    const firstRefs = ngMocks.findTemplateRefs(first, 'body');
    expect(firstRefs.length).toBe(2);
    expect(firstRefs[0].elementRef.nativeElement).toBe(
      bodies[0].nativeNode,
    );
    expect(firstRefs[1].elementRef.nativeElement).toBe(
      bodies[1].nativeNode,
    );
    const last = ngMocks.findTemplateRef(second, 'body');
    expect(last.elementRef.nativeElement).toBe(bodies[2].nativeNode);
  });
});
