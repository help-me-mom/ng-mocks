import { CommonModule } from '@angular/common';
import {
  Directive,
  HOST_TAG_NAME,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-find-instance-token:host-tag-name', () => {
  it('keeps equal tag names on separate elements in an embedded view', () => {
    TestBed.configureTestingModule({ imports: [CommonModule] });
    const fixture = MockRender(`
      <ng-template #body>
        <section><div class="parent"><div class="child"></div></div></section>
      </ng-template>
      <ng-container [ngTemplateOutlet]="body"></ng-container>
    `);
    const parent = ngMocks.find(fixture, '.parent');
    const child = ngMocks.find(fixture, '.child');

    // Angular creates the tag name at each node without registering a provider.
    expect(parent.injector.get(HOST_TAG_NAME)).toBe('div');
    expect(child.injector.get(HOST_TAG_NAME)).toBe('div');
    expect(child.providerTokens).not.toContain(HOST_TAG_NAME);
    expect(ngMocks.get(parent, HOST_TAG_NAME)).toBe('div');
    expect(ngMocks.get(child, HOST_TAG_NAME)).toBe('div');
    expect(ngMocks.findInstance(child, HOST_TAG_NAME)).toBe('div');
    expect(ngMocks.findInstances(parent, HOST_TAG_NAME)).toEqual([
      'div',
      'div',
    ]);
  });

  it('keeps aliases to equal tag names on the parent and child', () => {
    const tag = new InjectionToken<string>('tag');
    @Directive({
      selector: '[tagAlias]',
      standalone: false,
      providers: [{ provide: tag, useExisting: HOST_TAG_NAME }],
    })
    class TagAlias {}

    TestBed.configureTestingModule({ declarations: [TagAlias] });
    const fixture = MockRender(
      '<div tagAlias><div tagAlias class="child"></div></div>',
    );
    const parent = ngMocks.find(fixture, 'div');
    const child = ngMocks.find(fixture, '.child');
    expect(child.injector.get(tag)).toBe('div');
    expect(ngMocks.get(child, tag, undefined)).toBe('div');
    expect(ngMocks.findInstances(parent, tag)).toEqual([
      'div',
      'div',
    ]);
  });

  it('skips container and text nodes when collecting tag names', () => {
    const fixture = MockRender(
      '<section><ng-container><span>text</span></ng-container></section>',
    );
    const section = ngMocks.find(fixture, 'section');
    const container = section.childNodes[1];

    // Angular returns null for an optional tag name on the container anchor.
    expect(container.nativeNode.nodeName).toBe('#comment');
    expect(
      container.injector.get(HOST_TAG_NAME, null, { optional: true }),
    ).toBeNull();
    expect(ngMocks.findInstances(section, HOST_TAG_NAME)).toEqual([
      'section',
      'span',
    ]);
  });
});
