import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'section[resize]',
  ['standalone' as never]: false,
  template: 'source',
})
class ResizeComponent {}

@Component({
  selector: 'section[resize]',
  ['standalone' as never]: false,
  template: 'replacement',
})
class ResizeReplacementComponent {
  public resizeReplacementComponentGlobalEvent() {}
}

@Component({
  selector: 'resize-page',
  ['standalone' as never]: false,
  template: '<section (window:resize)="changed = true"></section>',
})
class ResizePageComponent {
  public changed = false;
}

@NgModule({
  declarations: [ResizeComponent, ResizePageComponent],
  exports: [ResizeComponent, ResizePageComponent],
})
class ResizeModule {}

@NgModule({
  imports: [ResizeModule],
  declarations: [ResizeReplacementComponent],
  exports: [ResizeReplacementComponent, ResizePageComponent],
})
class OwnerModule {}

/**
 * A window:resize listener can affect whether Angular matches section[resize].
 * The replacement must follow the original match and the page must still
 * receive the window event.
 */
describe('ng-mocks-global-replace:owner global event', () => {
  it('follows Angular when a global event selects a component', async () => {
    TestBed.configureTestingModule({ imports: [ResizeModule] });
    const native = ngMocks.formatText(
      MockRender(ResizePageComponent),
    );
    TestBed.resetTestingModule();

    await MockBuilder(OwnerModule).replace(
      ResizeComponent,
      ResizeReplacementComponent,
    );
    const fixture = MockRender(ResizePageComponent);
    expect(ngMocks.formatText(fixture)).toBe(
      native === 'source' ? 'replacement' : '',
    );
    window.dispatchEvent(new Event('resize'));
    expect(fixture.point.componentInstance.changed).toBe(true);
  });
});
