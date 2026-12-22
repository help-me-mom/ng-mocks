import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'button#submit',
  ['standalone' as never]: false,
  template: 'Submit',
})
class SubmitButton {}

@Component({
  selector: 'button:not(#submit)',
  ['standalone' as never]: false,
  template: 'Default',
})
class OtherButton {}

/**
 * Dropping the ID also selects a component that excludes that button.
 * Render the same native element and ID that Angular matches in a template.
 */
describe('mock-render-metadata:exclusive ID', () => {
  it('renders only the button selected by its ID', () => {
    TestBed.configureTestingModule({
      declarations: [SubmitButton, OtherButton],
    });
    const fixture = MockRender(SubmitButton);
    expect(ngMocks.formatText(fixture)).toBe('Submit');
    expect(fixture.point.nativeElement.id).toBe('submit');
  });
});
