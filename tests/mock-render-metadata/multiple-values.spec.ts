import { Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'select[multiple="multiple"][customSelect]',
  ['standalone' as never]: false,
})
class MultiSelectDirective {}

@Directive({
  selector: 'select[multiple=""][customSelect]',
  ['standalone' as never]: false,
})
class EmptyValueDirective {}

@Directive({
  selector: 'select[multiple="multiple"][customSelect]',
  ['standalone' as never]: false,
})
class MultipleInputDirective {
  @Input() public multiple = true;
}

@Directive({
  selector: 'select[multiple=""]',
  ['standalone' as never]: false,
})
class EmptyInputDirective {
  @Input() public multiple = true;
}

@Directive({
  selector: 'select[multiple="multiple"]',
  ['standalone' as never]: false,
})
class NativeSelectDirective {}

/**
 * Selectors that differ only by value can select the wrong directive.
 * Check the original directive and distinguish an empty attribute from
 * an input that was never bound.
 */
describe('mock-render-metadata:multiple values', () => {
  it('matches the original directive when the value alone determines the selector', () => {
    TestBed.configureTestingModule({
      declarations: [NativeSelectDirective],
    });
    const point = MockRender(NativeSelectDirective).point;
    expect(
      point.componentInstance instanceof NativeSelectDirective,
    ).toBe(true);
    expect(point.nativeElement.getAttribute('multiple')).toBe(
      'multiple',
    );
    expect(point.nativeElement.type).toBe('select-multiple');
  });

  it('keeps an omitted input separate from an empty selector value', () => {
    TestBed.configureTestingModule({
      declarations: [EmptyInputDirective],
    });
    const point = MockRender(EmptyInputDirective, {}).point;
    expect(point.componentInstance.multiple).toBe(true);
    expect(point.nativeElement.multiple).toBe(true);
    expect(point.nativeElement.getAttribute('multiple')).toBe('');
  });

  it('uses the same multiple selection as a literal select', () => {
    TestBed.configureTestingModule({
      declarations: [MultiSelectDirective],
    });
    const fixture = MockRender(
      '<select multiple="multiple" customSelect></select>',
    );
    const select = ngMocks.find(
      fixture,
      MultiSelectDirective,
    ).nativeElement;
    expect(select.multiple).toBe(true);
    expect(select.type).toBe('select-multiple');
  });

  it('creates a multiple select for the long form of a boolean attribute', () => {
    TestBed.configureTestingModule({
      declarations: [MultiSelectDirective],
    });
    const point = MockRender(MultiSelectDirective).point;
    expect(point.nativeElement.multiple).toBe(true);
    expect(point.nativeElement.type).toBe('select-multiple');
    expect(point.nativeElement.getAttribute('multiple')).toBe(
      'multiple',
    );
  });

  it('creates a multiple select for an empty attribute value', () => {
    TestBed.configureTestingModule({
      declarations: [EmptyValueDirective],
    });
    const point = MockRender(EmptyValueDirective).point;
    expect(point.nativeElement.multiple).toBe(true);
    expect(point.nativeElement.type).toBe('select-multiple');
    expect(point.nativeElement.getAttribute('multiple')).toBe('');
  });

  it('preserves the multiple input initializer when the binding is omitted', () => {
    TestBed.configureTestingModule({
      declarations: [MultipleInputDirective],
    });
    const point = MockRender(MultipleInputDirective, {}).point;
    expect(point.nativeElement.multiple).toBe(true);
    expect(point.nativeElement.type).toBe('select-multiple');
    expect(point.nativeElement.getAttribute('multiple')).toBe(
      'multiple',
    );
    expect(point.componentInstance.multiple).toBe(true);
  });
});
