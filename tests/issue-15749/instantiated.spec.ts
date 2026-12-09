import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

let realInnerConstructions = 0;

@NgModule({})
class InnerModule {
  public constructor() {
    realInnerConstructions += 1;
  }
}

@NgModule({ imports: [InnerModule] })
class LeafModule {}

@NgModule({ imports: [LeafModule] })
class SharedModule {}

@NgModule({})
class ReplacementModule {}

@NgModule({ imports: [LeafModule] })
class ConsumerModule {}

@Component({
  selector: 'target-instantiated-15749',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'real target',
})
class TargetComponent {}

@NgModule({
  imports: [
    LeafModule,
    SharedModule,
    { ngModule: SharedModule, providers: [] },
    ConsumerModule,
  ],
  declarations: [TargetComponent],
  exports: [TargetComponent],
})
class TargetModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('issue-15749:instantiated module', () => {
  it('does not construct a mocked import after an earlier TestBed instantiated it', async () => {
    realInnerConstructions = 0;
    await MockBuilder(TargetModule)
      .keep(LeafModule)
      .mock(InnerModule)
      .replace(SharedModule, ReplacementModule);
    expect(ngMocks.formatText(MockRender(TargetComponent))).toBe(
      'real target',
    );
    expect(realInnerConstructions).toBe(0);
    TestBed.resetTestingModule();

    await MockBuilder(null).keep(SharedModule);
    ngMocks.get(InnerModule);
    expect(realInnerConstructions).toBe(1);
    TestBed.resetTestingModule();

    // LeafModule has no declarations, so loading the wrong import can permit a successful render.
    await MockBuilder(TargetModule)
      .keep(LeafModule)
      .mock(InnerModule)
      .replace(SharedModule, ReplacementModule);
    expect(ngMocks.formatText(MockRender(TargetComponent))).toBe(
      'real target',
    );
    expect(realInnerConstructions).toBe(1);
  });
});
