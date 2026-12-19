import { Component, Input } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

// Angular documents both forms in its component selector guide.
@Component({
  selector: 'button[type="reset"]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'Reset',
})
class ResetButton {}

@Component({
  selector: 'button[yt-upload]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'Upload',
  host: { '[disabled]': 'pending' },
})
class UploadButton {
  @Input() public pending = false;
}

describe('mock-render-metadata:button-selector', () => {
  it('renders a component on a reset button', () => {
    TestBed.configureTestingModule({ declarations: [ResetButton] });
    const fixture = MockRender(ResetButton);
    expect(fixture.point.nativeElement.type).toBe('reset');
    expect(ngMocks.formatText(fixture)).toBe('Reset');
  });

  it('binds native properties on an attribute component', () => {
    TestBed.configureTestingModule({ declarations: [UploadButton] });
    const fixture = MockRender(UploadButton, { pending: true });
    expect(fixture.point.nativeElement.tagName).toBe('BUTTON');
    expect(fixture.point.nativeElement.disabled).toBe(true);
    expect(ngMocks.formatText(fixture)).toBe('Upload');
  });
});
