import {
  DebugNode,
  Directive,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[target]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {
  public constructor(
    public readonly templateRef: TemplateRef<object>,
    public readonly viewContainerRef: ViewContainerRef,
  ) {}
}

describe('ng-mocks-crawl:embedded-views', () => {
  beforeEach(() => MockBuilder(TargetDirective));

  it('keeps root text with the template that created the embedded view', () => {
    const fixture = MockRender(
      '<div><ng-template target #body>inside</ng-template></div>',
    );
    const target = ngMocks.findInstance(fixture, TargetDirective);
    target.viewContainerRef.createEmbeddedView(target.templateRef);
    fixture.detectChanges();

    expect(ngMocks.formatText(ngMocks.reveal(fixture, '#body'))).toBe(
      'inside',
    );
  });

  it('scopes template lookup to the requested instance of a repeated view', () => {
    const fixture = MockRender(`
      <ng-template target>
        <ng-container #row><ng-template #body></ng-template></ng-container>
      </ng-template>
    `);
    const target = ngMocks.findInstance(fixture, TargetDirective);
    target.viewContainerRef.createEmbeddedView(target.templateRef);
    target.viewContainerRef.createEmbeddedView(target.templateRef);
    fixture.detectChanges();

    const rows = ngMocks.revealAll(fixture, '#row');
    const bodies = ngMocks.findTemplateRefs(fixture, 'body');
    expect(rows.length).toBe(2);
    expect(bodies.length).toBe(2);
    expect(bodies[0].elementRef.nativeElement).not.toBe(
      bodies[1].elementRef.nativeElement,
    );
    for (let index = 0; index < rows.length; index += 1) {
      const row = rows[index];
      const matches = ngMocks.revealAll(row, '#body');
      expect(matches.length).toBe(1);
      expect(matches[0].nativeNode).toBe(
        bodies[index].elementRef.nativeElement,
      );
      // Starting at the child must resolve the same parent as a downward walk.
      ngMocks.crawl(matches[0], (_, parent) => {
        expect(parent).toBe(row);

        return true;
      });
    }
  });

  it('preserves root order and structural parents for sibling embedded views', () => {
    const fixture = MockRender(`
      <ng-template #first target><span>first</span><span>second</span></ng-template>
      <ng-template #second target><span>third</span><span>fourth</span></ng-template>
    `);
    const first = ngMocks.reveal(fixture, '#first');
    const second = ngMocks.reveal(fixture, '#second');
    const firstDirective = ngMocks.get(first, TargetDirective);
    const secondDirective = ngMocks.get(second, TargetDirective);
    firstDirective.viewContainerRef.createEmbeddedView(
      firstDirective.templateRef,
    );
    secondDirective.viewContainerRef.createEmbeddedView(
      secondDirective.templateRef,
    );
    fixture.detectChanges();

    const values: string[] = [];
    const parents: Array<DebugNode | undefined> = [];
    ngMocks.crawl(fixture.debugElement, (node, parent) => {
      if (node.nativeNode.nodeName === 'SPAN') {
        values.push(node.nativeNode.textContent);
        parents.push(parent);
      }
    });

    expect(values).toEqual(['first', 'second', 'third', 'fourth']);
    expect(parents[0]).toBe(first);
    expect(parents[1]).toBe(first);
    expect(parents[2]).toBe(second);
    expect(parents[3]).toBe(second);
  });
});
