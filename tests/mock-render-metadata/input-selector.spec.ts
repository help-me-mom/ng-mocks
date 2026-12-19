import { Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender } from 'ng-mocks';

@Directive({
  selector: 'input[inputValue], textarea[inputValue]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  host: { '[value]': 'inputValue' },
})
class InputDirective {
  @Input() public inputValue = 'default';
}

describe('mock-render-metadata:input-selector', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [InputDirective],
    });
  });

  it('applies the host binding to a native input', () => {
    const fixture = MockRender(InputDirective, {
      inputValue: 'bound',
    });
    expect(fixture.point.nativeElement.tagName).toBe('INPUT');
    expect(fixture.point.nativeElement.value).toBe('bound');
  });

  it('keeps the input default when the selector attribute is unbound', () => {
    const fixture = MockRender(InputDirective, {});
    expect(fixture.point.nativeElement.tagName).toBe('INPUT');
    expect(fixture.point.nativeElement.value).toBe('default');
  });
});
