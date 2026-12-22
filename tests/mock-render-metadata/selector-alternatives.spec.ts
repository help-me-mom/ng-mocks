import { Component, Directive, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: '[variant="primary"][tone="strong"]',
  ['standalone' as never]: false,
  template: '{{ variant }} {{ tone }}',
})
class PrimaryAction {
  @Input() public variant = 'initial';
  @Input() public tone = 'normal';
}

@Component({
  selector: '[variant]:not([variant="primary"])',
  ['standalone' as never]: false,
  template: 'Other',
})
class OtherAction {
  public otherActionSelectorAlternatives(): void {}
}

@Directive({
  selector: 'input[type="radio"],.radio-control',
  ['standalone' as never]: false,
})
class RadioControl {
  @Input() public type = 'default';
}

@Component({
  selector:
    '[aria-label="Save {draft}"],button[aria-label="Save {draft}"]',
  ['standalone' as never]: false,
  template: 'Save',
})
class DraftAction {}

/**
 * Selector literals can share names with inputs or contain template syntax.
 * Keep the selected host and only write values supplied by the caller.
 */
describe('mock-render-metadata:selector alternatives', () => {
  it('updates both inputs without matching the other action', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryAction, OtherAction],
    });
    const fixture = MockRender(PrimaryAction, {
      variant: 'primary',
      tone: 'strong',
    });
    expect(ngMocks.formatText(fixture)).toBe('primary strong');
    fixture.componentInstance.variant = 'secondary';
    fixture.componentInstance.tone = 'soft';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('secondary soft');
    expect(ngMocks.findInstances(fixture, OtherAction)).toEqual([]);
  });

  it('leaves the second input at its default when omitted', () => {
    TestBed.configureTestingModule({
      declarations: [PrimaryAction, OtherAction],
    });
    const fixture = MockRender(PrimaryAction, { variant: 'primary' });
    expect(ngMocks.formatText(fixture)).toBe('primary normal');
  });

  it('sets the radio type on the element and preserves the directive default', () => {
    TestBed.configureTestingModule({ declarations: [RadioControl] });
    const point = MockRender(RadioControl, {}).point;
    expect(point.nativeElement.type).toBe('radio');
    expect(
      point.nativeElement.classList.contains('radio-control'),
    ).toBe(true);
    expect(ngMocks.get(point, RadioControl).type).toBe('default');
  });

  it('keeps the button when neither literal can be copied into the wrapper', () => {
    TestBed.configureTestingModule({ declarations: [DraftAction] });
    const fixture = MockRender(DraftAction);
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(ngMocks.formatText(fixture)).toBe('Save');
  });
});
