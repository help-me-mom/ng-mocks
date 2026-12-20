import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'button[items\\$]',
  ['standalone' as never]: false,
  template: '{{ items$ }}',
})
class ItemsComponent {
  @Input() public items$ = '';
}

describe('mock-render-metadata:escaped attribute', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [ItemsComponent],
    });
  });

  it('lets Angular match a bound input whose name ends with a dollar sign', () => {
    const fixture = MockRender('<button [items$]="label"></button>', {
      label: 'Save',
    });
    expect(
      ngMocks.findInstances(fixture, ItemsComponent).length,
    ).toBe(1);
    expect(ngMocks.formatText(fixture)).toBe('Save');
  });

  it('renders the component once on its native button', () => {
    const fixture = MockRender(ItemsComponent, { items$: 'Save' });
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(
      ngMocks.findInstances(fixture, ItemsComponent).length,
    ).toBe(1);
    expect(ngMocks.formatText(fixture)).toBe('Save');
  });
});
