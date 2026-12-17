import { CommonModule } from '@angular/common';
import {
  Component,
  Directive,
  ExistingProvider,
  forwardRef,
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

  it('keeps forwarded aliases to equal tag names on the parent and child', () => {
    const tag = new InjectionToken<string>('tag');
    let reads = 0;
    let receiver: object | undefined;
    const alias: ExistingProvider = {
      get provide() {
        receiver = this;
        reads += 1;
        return tag;
      },
      get multi() {
        receiver = this;
        reads += 1;
        return false;
      },
      useExisting: forwardRef(() => {
        reads += 1;
        return HOST_TAG_NAME;
      }),
    };
    @Directive({
      selector: '[tagAlias]',
      standalone: false,
      providers: [[alias]],
    })
    class TagAlias {}

    TestBed.configureTestingModule({ declarations: [TagAlias] });
    const fixture = MockRender(
      '<div tagAlias><div tagAlias class="child"></div></div>',
    );
    const parent = ngMocks.find(fixture, 'div');
    const child = ngMocks.find(fixture, '.child');
    // Let Angular resolve both aliases before counting further reads.
    expect(parent.injector.get(tag)).toBe('div');
    expect(child.injector.get(tag)).toBe('div');
    expect(receiver).toBe(alias);
    const resolved = reads;
    expect(ngMocks.get(child, tag, undefined)).toBe('div');
    expect(ngMocks.findInstance(child, tag, undefined)).toBe('div');
    expect(ngMocks.findInstances(parent, tag)).toEqual([
      'div',
      'div',
    ]);
    expect(reads).toBe(resolved);
  });

  it('tracks the resolved alias separately for each node and view', () => {
    const tag = new InjectionToken<string>('tag');
    let local = false;
    let reads = 0;
    @Directive({
      selector: '[tagAlias]',
      standalone: false,
      providers: [
        {
          provide: tag,
          useExisting: forwardRef(() => {
            reads += 1;
            return local ? HOST_TAG_NAME : 'source';
          }),
        },
      ],
    })
    class TagAlias {}

    @Component({
      selector: 'tag-parent',
      standalone: false,
      providers: [
        { provide: 'source', useValue: 'div' },
        { provide: tag, useExisting: 'source' },
      ],
      template: '<div tagAlias></div><div tagAlias></div>',
    })
    class TagParent {}

    TestBed.configureTestingModule({
      declarations: [TagParent, TagAlias],
    });
    const fixture = MockRender(
      '<tag-parent></tag-parent><tag-parent></tag-parent>',
    );
    const [first, sibling, repeated] = ngMocks.findAll(
      fixture,
      'div',
    );
    // Both siblings share a view. The first node repeats in the next view.
    local = true;
    expect(first.injector.get(tag)).toBe('div');
    local = false;
    expect(sibling.injector.get(tag)).toBe('div');
    expect(repeated.injector.get(tag)).toBe('div');
    const resolved = reads;
    expect(ngMocks.get(first, tag, undefined)).toBe('div');
    expect(ngMocks.get(sibling, tag, undefined)).toBeUndefined();
    expect(ngMocks.get(repeated, tag, undefined)).toBeUndefined();
    expect(reads).toBe(resolved);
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
