import { Component, Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'input[style],.choice',
  ['standalone' as never]: false,
})
class StyleDirective {
  @Input('style') public styles = '';
}

@Directive({
  selector: 'button[class]',
  ['standalone' as never]: false,
})
class ClassDirective {
  @Input('class') public classes = '';
}

@Component({
  selector: 'button[class]',
  ['standalone' as never]: false,
  template: '{{ classes }}',
})
class ClassComponent {
  @Input('class') public classes = '';
}

let creations = 0;

@Directive({
  selector: 'ng-template[class]',
  ['standalone' as never]: false,
})
class SlotDirective {
  @Input('class') public classes = '';
  @Input('style') public styles = '';

  public constructor() {
    creations += 1;
  }
}

describe('mock-render-metadata:styling selector', () => {
  it('renders a directive with a style input on its native host', () => {
    TestBed.configureTestingModule({
      declarations: [StyleDirective],
    });
    const fixture = MockRender(StyleDirective, {
      style: 'color: red',
    });

    expect(fixture.point.nativeElement.tagName).toBe('INPUT');
    expect(fixture.point.componentInstance.styles).toContain('red');
  });

  it('renders a directive with a class input through a factory', () => {
    TestBed.configureTestingModule({
      declarations: [ClassDirective],
    });
    const render = MockRenderFactory(ClassDirective, ['class']);
    const fixture = render({ class: 'active' });

    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(fixture.point.componentInstance.classes).toBe('active');
  });

  it('matches only one component on the button', () => {
    TestBed.configureTestingModule({
      declarations: [ClassComponent],
    });
    const fixture = MockRender(ClassComponent, { class: 'active' });

    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(fixture.point.nativeElement.textContent).toBe('active');
    expect(fixture.point.componentInstance.classes).toBe('active');
  });

  it('creates only one directive on a template anchor', () => {
    creations = 0;
    TestBed.configureTestingModule({
      declarations: [SlotDirective],
    });
    const fixture = MockRender(SlotDirective, { class: 'active' });

    expect(fixture.point.nativeNode.nodeType).toBe(8);
    expect(fixture.point.componentInstance.classes).toBe('active');
    expect(creations).toBe(1);
    expect(
      ngMocks.revealAll(fixture, ['class', 'active']).length,
    ).toBe(1);
    expect(
      ngMocks.findTemplateRefs(fixture, ['class', 'active']).length,
    ).toBe(1);
    expect(ngMocks.revealAll(fixture, ['style'])).toEqual([]);
  });

  it('finds only the styling input bound on the template', () => {
    TestBed.configureTestingModule({
      declarations: [SlotDirective],
    });
    const fixture = MockRender(SlotDirective, {
      style: 'color: red',
    });

    expect(fixture.point.componentInstance.styles).toContain('red');
    expect(
      ngMocks.revealAll(fixture, ['style', 'color: red']).length,
    ).toBe(1);
    expect(
      ngMocks.findTemplateRefs(fixture, ['style', 'color: red'])
        .length,
    ).toBe(1);
    expect(ngMocks.revealAll(fixture, ['class'])).toEqual([]);
  });

  it('forwards a class input when the template selector excludes that attribute', () => {
    creations = 0;
    TestBed.configureTestingModule({
      declarations: [SlotDirective],
    }).overrideDirective(SlotDirective, {
      set: { selector: 'ng-template:not([class])' },
    });
    const fixture = MockRender(SlotDirective, { class: 'active' });

    expect(fixture.point.nativeNode.nodeType).toBe(8);
    expect(fixture.point.componentInstance.classes).toBe('active');
    expect(creations).toBe(1);
  });
});
