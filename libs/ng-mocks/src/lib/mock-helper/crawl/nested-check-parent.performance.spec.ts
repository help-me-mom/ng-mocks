import { Component, DebugElement, ElementRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender } from '../../mock-render/mock-render';
import { ngMocks } from '../mock-helper';

@Component({
  selector: 'list-shell',
  standalone: false,
  template: '<ng-content></ng-content>',
})
class ListShell {}

/**
 * A native reference lookup compares the injector on each item with its parent.
 * Each item already declares its list as the parent, so adding items should
 * not cause Angular to rebuild the list of debug children again.
 */
describe('nested-check-parent:performance', () => {
  it('keeps the number of sibling reads constant for direct children', () => {
    MockRender(
      '<ul class="short"><li></li></ul>' +
        '<ul class="long"><li></li><li></li><li></li><li></li></ul>',
    );
    // Angular creates a new wrapper for each access to node.parent.
    const children = spyOnProperty(
      DebugElement.prototype,
      'childNodes',
      'get',
    ).and.callThrough();
    const short = ngMocks.findInstances<ElementRef>(
      'ul.short',
      ElementRef,
    );
    expect(short.length).toBe(2);
    expect(short[0].nativeElement.nodeName).toBe('UL');
    let shortReads = 0;
    for (const { object } of children.calls.all()) {
      if (
        object instanceof DebugElement &&
        object.nativeNode === short[0].nativeElement
      ) {
        shortReads += 1;
      }
    }
    expect(shortReads).toBeGreaterThan(0);

    children.calls.reset();
    const long = ngMocks.findInstances<ElementRef>(
      'ul.long',
      ElementRef,
    );
    expect(long.length).toBe(5);
    expect(long[0].nativeElement.nodeName).toBe('UL');
    let longReads = 0;
    for (const { object } of children.calls.all()) {
      if (
        object instanceof DebugElement &&
        object.nativeNode === long[0].nativeElement
      ) {
        longReads += 1;
      }
    }
    expect(longReads).toBe(shortReads);
  });

  it('keeps the number of sibling reads constant for projected children', () => {
    TestBed.configureTestingModule({ declarations: [ListShell] });
    MockRender(
      '<list-shell class="short"><li></li></list-shell>' +
        '<list-shell class="long"><li></li><li></li><li></li><li></li></list-shell>',
    );
    // Angular creates a new wrapper for each access to node.parent.
    const children = spyOnProperty(
      DebugElement.prototype,
      'childNodes',
      'get',
    ).and.callThrough();
    const short = ngMocks.findInstances<ElementRef>(
      'list-shell.short',
      ElementRef,
    );
    expect(short.length).toBe(2);
    expect(short[0].nativeElement.nodeName).toBe('LIST-SHELL');
    let shortReads = 0;
    for (const { object } of children.calls.all()) {
      if (
        object instanceof DebugElement &&
        object.nativeNode === short[0].nativeElement
      ) {
        shortReads += 1;
      }
    }
    expect(shortReads).toBeGreaterThan(0);

    children.calls.reset();
    const long = ngMocks.findInstances<ElementRef>(
      'list-shell.long',
      ElementRef,
    );
    expect(long.length).toBe(5);
    expect(long[0].nativeElement.nodeName).toBe('LIST-SHELL');
    let longReads = 0;
    for (const { object } of children.calls.all()) {
      if (
        object instanceof DebugElement &&
        object.nativeNode === long[0].nativeElement
      ) {
        longReads += 1;
      }
    }
    expect(longReads).toBe(shortReads);
  });

  it('shares the parent lookup when the selector matches projected siblings', () => {
    TestBed.configureTestingModule({ declarations: [ListShell] });
    MockRender(
      '<list-shell class="short"><li></li></list-shell>' +
        '<list-shell class="long"><li></li><li></li><li></li><li></li></list-shell>',
    );
    const shortHost = ngMocks.find('list-shell.short');
    const longHost = ngMocks.find('list-shell.long');
    // Each matched item starts a separate crawl under the same projection host.
    const children = spyOnProperty(
      DebugElement.prototype,
      'childNodes',
      'get',
    ).and.callThrough();
    const short = ngMocks.findInstances<ElementRef>(
      'list-shell.short li',
      ElementRef,
    );
    expect(short.length).toBe(1);
    expect(short[0].nativeElement.nodeName).toBe('LI');
    let shortReads = 0;
    for (const { object } of children.calls.all()) {
      if (
        object instanceof DebugElement &&
        object.nativeNode === shortHost.nativeElement
      ) {
        shortReads += 1;
      }
    }
    expect(shortReads).toBeGreaterThan(0);

    children.calls.reset();
    const long = ngMocks.findInstances<ElementRef>(
      'list-shell.long li',
      ElementRef,
    );
    expect(long.length).toBe(4);
    expect(long[0].nativeElement.nodeName).toBe('LI');
    let longReads = 0;
    for (const { object } of children.calls.all()) {
      if (
        object instanceof DebugElement &&
        object.nativeNode === longHost.nativeElement
      ) {
        longReads += 1;
      }
    }
    expect(longReads).toBe(shortReads);
  });

  it('shares the parent lookup for separate projected conditional views', () => {
    TestBed.configureTestingModule({ declarations: [ListShell] });
    MockRender(
      `<list-shell class="short">
        @if (visible) {<li>one</li>}
        @if (visible) {<li>two</li>}
      </list-shell>
      <list-shell class="long">
        @if (visible) {<li>one</li>}
        @if (visible) {<li>two</li>}
        @if (visible) {<li>three</li>}
        @if (visible) {<li>four</li>}
      </list-shell>`,
      { visible: true },
    );
    const shortHost = ngMocks.find('list-shell.short');
    const longHost = ngMocks.find('list-shell.long');
    const shortItems = ngMocks.findAll(shortHost, 'li');
    const longItems = ngMocks.findAll(longHost, 'li');
    const children = spyOnProperty(
      DebugElement.prototype,
      'childNodes',
      'get',
    ).and.callThrough();
    const short = ngMocks.findInstances<ElementRef>(
      'list-shell.short li',
      ElementRef,
    );
    const long = ngMocks.findInstances<ElementRef>(
      'list-shell.long li',
      ElementRef,
    );

    // The lookup visits each item, its conditional anchor and the item's text.
    expect(short.length).toBe(6);
    expect(long.length).toBe(12);
    for (let index = 0; index < 2; index += 1) {
      expect(short[index * 3].nativeElement).toBe(
        shortItems[index].nativeElement,
      );
      expect(short[index * 3 + 1].nativeElement.nodeName).toBe(
        '#comment',
      );
      expect(short[index * 3 + 2].nativeElement).toBe(
        shortItems[index].nativeElement.firstChild,
      );
    }
    for (let index = 0; index < 4; index += 1) {
      expect(long[index * 3].nativeElement).toBe(
        longItems[index].nativeElement,
      );
      expect(long[index * 3 + 1].nativeElement.nodeName).toBe(
        '#comment',
      );
      expect(long[index * 3 + 2].nativeElement).toBe(
        longItems[index].nativeElement.firstChild,
      );
    }
    let shortReads = 0;
    let longReads = 0;
    for (const { object } of children.calls.all()) {
      if (
        object instanceof DebugElement &&
        object.nativeNode === shortHost.nativeElement
      ) {
        shortReads += 1;
      }
      if (
        object instanceof DebugElement &&
        object.nativeNode === longHost.nativeElement
      ) {
        longReads += 1;
      }
    }
    expect(shortReads).toBeGreaterThan(0);
    expect(longReads).toBe(shortReads);
  });
});
