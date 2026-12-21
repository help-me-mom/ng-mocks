import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'button#save',
  ['standalone' as never]: false,
  template: '{{ label }}',
})
class SaveComponent {
  @Input() public label = 'Save';
}

/**
 * Dropping an ID from a selector can prevent Angular from creating the target.
 * Compare a template match with direct rendering on the same native tag.
 */
describe('mock-render-metadata:id selector', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [SaveComponent] });
  });

  it('lets Angular select the button in a template', () => {
    const fixture = MockRender('<button id="save"></button>');
    expect(ngMocks.formatText(fixture)).toBe('Save');
    expect(ngMocks.findInstance(fixture, SaveComponent).label).toBe(
      'Save',
    );
  });

  it('keeps the native button when rendering the component', () => {
    const fixture = MockRender(SaveComponent, { label: 'Apply' });
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(ngMocks.formatText(fixture)).toBe('Apply');
  });

  it('renders an ID selector without a tag through the factory', () => {
    TestBed.overrideComponent(SaveComponent, {
      set: { selector: '#save' },
    });
    const factory = MockRenderFactory(SaveComponent, ['label']);
    factory.configureTestBed();
    const fixture = factory({ label: 'Submit' });
    expect(fixture.point.componentInstance.label).toBe('Submit');
    expect(ngMocks.formatText(fixture)).toBe('Submit');
  });
});
