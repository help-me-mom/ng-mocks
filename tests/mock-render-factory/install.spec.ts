import { Component, Input, NgModule, OnInit } from '@angular/core';

import { MockBuilder, MockRenderFactory, ngMocks } from 'ng-mocks';

@Component({
  selector: 'target-mock-render-factory-install',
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

describe('mock-render-factory:install', () => {
  describe('change detection', () => {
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

  describe('explicit', () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);

    ngMocks.faster();
    beforeAll(() => MockBuilder(TargetComponent, TargetModule));
    beforeAll(() => factory.configureTestBed());

    it('renders 1 value', () => {
      const fixture = factory({ value: 1 });
      expect(ngMocks.formatText(fixture)).toEqual('1');
    });

    it('renders 2 value', () => {
      const fixture = factory({ value: 2 });
      expect(ngMocks.formatText(fixture)).toEqual('2');
    });
  });

  describe('auto', () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);

    ngMocks.faster();
    beforeAll(() => MockBuilder(TargetComponent, TargetModule));

    it('installs and renders 1 value', () => {
      const fixture = factory({ value: 1 });
      expect(ngMocks.formatText(fixture)).toEqual('1');
    });

    it('does not install and renders 2 value', () => {
      const fixture = factory({ value: 2 });
      expect(ngMocks.formatText(fixture)).toEqual('2');
    });
  });

  describe('each', () => {
    const factory = MockRenderFactory(TargetComponent, ['value']);

    beforeEach(() => MockBuilder(TargetComponent, TargetModule));

    it('installs and renders 1 value', () => {
      const fixture = factory({ value: 1 });
      expect(ngMocks.formatText(fixture)).toEqual('1');
    });

    it('installs and renders 2 value', () => {
      const fixture = factory({ value: 2 });
      expect(ngMocks.formatText(fixture)).toEqual('2');
    });
  });
});
