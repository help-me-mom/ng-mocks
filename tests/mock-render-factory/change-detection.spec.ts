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

  it('keeps the compiled binding when the caller reuses the list', () => {
    const keys: 'value'[] = ['value'];
    const render = MockRenderFactory(TargetComponent, keys);
    keys.pop();

    // The binding is absent on the first render, so the proxy must come from the compiled list.
    const params: { value?: number } = {};
    const fixture = render(params);
    expect(render.bindings).toEqual(['value']);
    params.value = 42;
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('42');
    fixture.componentInstance.value = 43;
    expect(params.value).toBe(43);
  });

  it('defers initialization until the first check', () => {
    const fixture = factory({ value: 1 });
    const bindings: 'value'[] | null | undefined = factory.bindings;
    expect(bindings).toEqual(['value']);
    expect(fixture.point.componentInstance.initialized).toBe(false);
    fixture.detectChanges();
    expect(fixture.point.componentInstance.initialized).toBe(true);
    expect(ngMocks.formatText(fixture)).toEqual('1');
  });

  it('keeps the proxy consistent with the template when exposed keys change', () => {
    const render = MockRenderFactory(TargetComponent, ['value']);
    render.bindings!.pop();
    const params: { value?: number } = {};
    const fixture = render(params);
    fixture.componentInstance.value = 6;
    expect(params.value).toBe(6);
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('6');
  });

  it('allows the caller to request an immediate check', () => {
    const fixture = factory({ value: 1 }, true);
    expect(fixture.point.componentInstance.initialized).toBe(true);
    expect(ngMocks.formatText(fixture)).toEqual('1');
  });
});
