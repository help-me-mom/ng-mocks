import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@NgModule({})
class InnerModule {}

@Component({
  selector: 'leaf-classic-15749',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'real leaf',
})
class LeafComponent {}

@NgModule({
  imports: [InnerModule],
  declarations: [LeafComponent],
  exports: [LeafComponent],
})
class LeafModule {}

@NgModule({ imports: [LeafModule] })
class SharedModule {}

@NgModule({})
class SharedReplacementModule {}

@NgModule({ imports: [LeafModule] })
class ConsumerModule {}

@NgModule({
  imports: [
    LeafModule,
    SharedModule,
    { ngModule: SharedModule, providers: [] },
    ConsumerModule,
  ],
  exports: [LeafModule],
})
class TargetModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('issue-15749', () => {
  it('renders a kept leaf after both imports select the replacement', async () => {
    await MockBuilder(TargetModule)
      .keep(LeafModule)
      .mock(InnerModule)
      .replace(SharedModule, SharedReplacementModule);
    const first = MockRender(
      '<leaf-classic-15749></leaf-classic-15749>',
    );
    expect(ngMocks.formatText(first)).toBe('real leaf');
    expect(ngMocks.get(SharedReplacementModule)).toBeDefined();
    TestBed.resetTestingModule();

    await MockBuilder().keep(SharedModule);
    TestBed.resetTestingModule();

    // The plain and ModuleWithProviders imports both resolve the shared module.
    await MockBuilder(TargetModule)
      .keep(LeafModule)
      .mock(InnerModule)
      .replace(SharedModule, SharedReplacementModule);
    const next = MockRender(
      '<leaf-classic-15749></leaf-classic-15749>',
    );
    expect(ngMocks.formatText(next)).toBe('real leaf');
    expect(ngMocks.get(SharedReplacementModule)).toBeDefined();
  });
});
