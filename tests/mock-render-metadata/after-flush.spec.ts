import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({ standalone: true, template: 'page' })
class PageComponent {}

describe('mock-render-metadata:after flush', () => {
  it('renders a selectorless component after it was a TestBed root', () => {
    const first = TestBed.createComponent(PageComponent);
    first.detectChanges();
    expect(ngMocks.formatText(first)).toBe('page');

    ngMocks.flushTestBed();
    const second = MockRender(PageComponent);
    expect(ngMocks.formatText(second)).toBe('page');
  });
});
