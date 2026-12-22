import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'a[href="#home"]',
  ['standalone' as never]: false,
  template: 'Home',
})
class HomeLink {}

@Component({
  selector: 'a:not([href="#home"])',
  ['standalone' as never]: false,
  template: 'Other',
})
class OtherLink {}

@Component({
  selector: 'button[aria-label="save changes"]',
  ['standalone' as never]: false,
  template: 'Save',
})
class SaveChanges {}

/**
 * Fragments and spaces are part of the selector value.
 * Dropping the attribute can also select a component that excludes that value.
 */
describe('mock-render-metadata:native selector values', () => {
  it('keeps the fragment on a link with an exclusive selector', () => {
    TestBed.configureTestingModule({
      declarations: [HomeLink, OtherLink],
    });
    const fixture = MockRender(HomeLink);
    expect(ngMocks.formatText(fixture)).toBe('Home');
    expect(fixture.point.nativeElement.getAttribute('href')).toBe(
      '#home',
    );
  });

  it('preserves a label containing a space', () => {
    TestBed.configureTestingModule({ declarations: [SaveChanges] });
    const fixture = MockRenderFactory(SaveChanges)();
    expect(ngMocks.formatText(fixture)).toBe('Save');
    expect(
      fixture.point.nativeElement.getAttribute('aria-label'),
    ).toBe('save changes');
  });
});
