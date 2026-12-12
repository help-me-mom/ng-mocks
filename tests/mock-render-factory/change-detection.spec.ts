import { Component, Input, NgModule, OnInit } from '@angular/core';

import { MockBuilder, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-mock-render-factory-change-detection',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ value }}',
})
class TargetComponent implements OnInit {
  @Input() public readonly value: number | null = null;
  public initialized = false;

  public ngOnInit(): void {
    this.initialized = true;
  }
}

@NgModule({
  declarations: [TargetComponent],
})
class TargetModule {}

describe('mock-render-factory:change detection', () => {
  const factory = MockRenderFactory(TargetComponent, ['value'], {
    detectChanges: false,
  });

  beforeEach(() => MockBuilder(TargetComponent, TargetModule));

  it('defers initialization until the first check', () => {
    const fixture = factory({ value: 1 });
    const bindings: 'value'[] | null | undefined = factory.bindings;
    expect(bindings).toEqual(['value']);
    expect(fixture.point.componentInstance.initialized).toBe(false);
    fixture.detectChanges();
    expect(fixture.point.componentInstance.initialized).toBe(true);
    expect(ngMocks.formatText(fixture)).toEqual('1');
  });

  it('allows the caller to request an immediate check', () => {
    const fixture = factory({ value: 1 }, true);
    expect(fixture.point.componentInstance.initialized).toBe(true);
    expect(ngMocks.formatText(fixture)).toEqual('1');
  });
});
