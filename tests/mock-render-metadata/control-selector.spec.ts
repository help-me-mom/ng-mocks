import { Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: 'input[type="radio"][customRadio]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class RadioDirective {}

@Directive({
  selector: 'select[multiple][customSelect]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SelectDirective {}

@Directive({
  selector: 'select[multiple][customSelect]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SelectInputDirective {
  @Input() public multiple = true;
}

@Directive({
  selector: 'input[type="radio"][customRadio]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class RadioInputDirective {
  @Input('type') public inputType?: string;
}

describe('mock-render-metadata:control-selector', () => {
  it('renders a radio input with native checked state', () => {
    TestBed.configureTestingModule({
      declarations: [RadioDirective],
    });
    const point = MockRender(RadioDirective).point;
    expect(point.nativeElement.type).toBe('radio');
    ngMocks.change(point, true);
    expect(point.nativeElement.checked).toBe(true);
  });

  it('renders a multiple select with native multiple selection', () => {
    TestBed.configureTestingModule({
      declarations: [SelectDirective],
    });
    const point = MockRender(SelectDirective).point;
    expect(point.nativeElement.multiple).toBe(true);
    expect(point.nativeElement.type).toBe('select-multiple');
  });

  it('keeps an omitted multiple input separate from the native attribute', () => {
    TestBed.configureTestingModule({
      declarations: [SelectInputDirective],
    });
    const point = MockRender(SelectInputDirective, {}).point;
    expect(point.componentInstance.multiple).toBe(true);
    expect(point.nativeElement.multiple).toBe(true);
  });

  it('keeps an omitted type input separate from the native attribute', () => {
    TestBed.configureTestingModule({
      declarations: [RadioInputDirective],
    });
    const point = MockRender(RadioInputDirective, {}).point;
    expect(point.componentInstance.inputType).toBeUndefined();
    expect(point.nativeElement.type).toBe('radio');
  });
});
