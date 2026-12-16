import { CommonModule } from '@angular/common';
import { TemplateRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-find-instance-token:template-ref', () => {
  it('uses the fallback when an element has no template', () => {
    const fixture = MockRender('<div>text</div>');
    const element = ngMocks.find(fixture, 'div');

    expect(
      ngMocks.get(element, TemplateRef, undefined),
    ).toBeUndefined();
    expect(
      ngMocks.findInstance(element, TemplateRef, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(element, TemplateRef)).toEqual([]);
  });

  it('finds each template once after ordinary elements and containers', () => {
    const fixture = MockRender(`
      <section>
        <ng-container><span>text</span></ng-container>
        <ng-template #first></ng-template>
        <ng-template #second></ng-template>
      </section>
    `);
    const section = ngMocks.find(fixture, 'section');
    const first = ngMocks.reveal(fixture, '#first');
    const second = ngMocks.reveal(fixture, '#second');

    // Angular can create a new reference on every request for the same anchor.
    expect(
      ngMocks.get(first, TemplateRef).elementRef.nativeElement,
    ).toBe(first.nativeNode);
    expect(
      ngMocks.findInstance(section, TemplateRef).elementRef
        .nativeElement,
    ).toBe(first.nativeNode);
    const refs = ngMocks.findInstances(section, TemplateRef);
    expect(refs.length).toBe(2);
    expect(refs[0].elementRef.nativeElement).toBe(first.nativeNode);
    expect(refs[1].elementRef.nativeElement).toBe(second.nativeNode);
  });

  it('finds the structural parent template from its embedded root', () => {
    TestBed.configureTestingModule({ imports: [CommonModule] });
    const fixture = MockRender(`
      <ng-template #body [ngTemplateOutlet]="body">
        <span></span>
      </ng-template>
    `);
    const anchor = ngMocks.reveal(fixture, '#body');
    const child = ngMocks.find(fixture, 'span');

    expect(
      ngMocks.get(child, TemplateRef).elementRef.nativeElement,
    ).toBe(anchor.nativeNode);
    expect(
      ngMocks.findInstance(child, TemplateRef).elementRef
        .nativeElement,
    ).toBe(anchor.nativeNode);
    const refs = ngMocks.findInstances(child, TemplateRef);
    expect(refs.length).toBe(1);
    expect(refs[0].elementRef.nativeElement).toBe(anchor.nativeNode);
  });
});
