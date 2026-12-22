import { Component, Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({ standalone: true })
class ButtonStyle {
  @Input() public variant = 'initial';
}

@Component({
  selector: 'button[variant="primary"]',
  standalone: true,
  hostDirectives: [{ directive: ButtonStyle, inputs: ['variant'] }],
  template: 'Save',
})
class SaveButton {}

@Component({
  selector: 'button:not([variant="primary"])',
  standalone: true,
  template: 'Other',
})
class OtherButton {}

@Component({
  selector: '[variant]:not([variant="primary"])',
  standalone: true,
  template: 'Another',
})
class OtherVariant {}

/**
 * A component selector can name an input that belongs to a host directive.
 * Generated selectors must forward the public binding and its updates to that directive.
 */
describe('mock-render-metadata:host selector input', () => {
  it('updates the host directive when another button excludes the variant', () => {
    TestBed.configureTestingModule({
      imports: [SaveButton, OtherButton],
    });
    const fixture = MockRender(SaveButton, { variant: 'primary' });
    const style = ngMocks.get(fixture.point, ButtonStyle);
    expect(style.variant).toBe('primary');
    expect(ngMocks.input(fixture.point, 'variant')).toBe('primary');
    fixture.componentInstance.variant = 'secondary';
    fixture.detectChanges();
    expect(style.variant).toBe('secondary');
  });

  it('updates the host directive when another component matches by attribute', () => {
    TestBed.configureTestingModule({
      imports: [SaveButton, OtherVariant],
    });
    const fixture = MockRender(SaveButton, { variant: 'primary' });
    const style = ngMocks.get(fixture.point, ButtonStyle);
    expect(style.variant).toBe('primary');
    expect(ngMocks.input(fixture.point, 'variant')).toBe('primary');
    fixture.componentInstance.variant = 'secondary';
    fixture.detectChanges();
    expect(style.variant).toBe('secondary');
  });

  it('updates the variant exposed by the host directive', () => {
    TestBed.configureTestingModule({ imports: [SaveButton] });
    const fixture = MockRender(SaveButton, { variant: 'primary' });
    const style = ngMocks.get(fixture.point, ButtonStyle);
    expect(style.variant).toBe('primary');
    fixture.componentInstance.variant = 'secondary';
    fixture.detectChanges();
    expect(style.variant).toBe('secondary');
  });
});
