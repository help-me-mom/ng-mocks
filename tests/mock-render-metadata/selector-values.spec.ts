import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: '[columns="date,time,location"]',
  ['standalone' as never]: false,
  template: 'Schedule',
})
class ScheduleComponent {}

@Component({
  selector: 'button:not([title="Close (Esc)"])',
  ['standalone' as never]: false,
  template: 'Close',
})
class CloseComponent {}

@Component({
  selector: '[columns="date,time,location"],button',
  ['standalone' as never]: false,
  template: 'Choose',
})
class ChooseComponent {}

/**
 * A comma inside an attribute value can look like a selector separator.
 * Keep the whole value and still recognize the next selector alternative.
 */
describe('mock-render-metadata:selector values', () => {
  it('keeps commas inside an attribute value', () => {
    TestBed.configureTestingModule({
      declarations: [ScheduleComponent],
    });

    expect(ngMocks.formatText(MockRender(ScheduleComponent))).toBe(
      'Schedule',
    );
  });

  it('selects a real alternative after a comma-separated attribute value', () => {
    TestBed.configureTestingModule({
      declarations: [ChooseComponent],
    });

    const fixture = MockRender(ChooseComponent);
    expect(ngMocks.formatText(ngMocks.find(fixture, 'button'))).toBe(
      'Choose',
    );
  });

  it('keeps a closing parenthesis inside an excluded attribute value', () => {
    TestBed.configureTestingModule({
      declarations: [CloseComponent],
    });

    expect(ngMocks.formatText(MockRender(CloseComponent))).toBe(
      'Close',
    );
  });
});
