import {
  Component,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockPipe, MockRender, ngMocks } from 'ng-mocks';

@NgModule({})
class InnerModule {}

@Component({
  selector: 'leaf-global-15749',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'leaf',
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

@Pipe({
  name: 'label15749',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class LabelPipe implements PipeTransform {
  public transform(value: string): string {
    return `real ${value}`;
  }
}

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('issue-15749:global replace', () => {
  afterEach(() => ngMocks.globalWipe(SharedModule));

  it('renders the global replacement before and after a mixed TestBed kept the shared module', async () => {
    ngMocks.globalReplace(SharedModule, SharedReplacementModule);
    await MockBuilder(TargetModule)
      .keep(LeafModule)
      .mock(InnerModule);
    const first = MockRender(
      '<leaf-global-15749></leaf-global-15749>',
    );
    expect(ngMocks.formatText(first)).toBe('leaf');
    expect(ngMocks.get(SharedReplacementModule)).toBeDefined();

    TestBed.resetTestingModule();
    ngMocks.globalWipe(SharedModule);
    // Mixing a real import and a mocked declaration makes TestBed keep the real import graph.
    TestBed.configureTestingModule({
      imports: [SharedModule],
      declarations: [MockPipe(LabelPipe)],
    });

    TestBed.resetTestingModule();
    ngMocks.globalReplace(SharedModule, SharedReplacementModule);
    await MockBuilder(TargetModule)
      .keep(LeafModule)
      .mock(InnerModule);
    const next = MockRender(
      '<leaf-global-15749></leaf-global-15749>',
    );
    expect(ngMocks.formatText(next)).toBe('leaf');
    expect(ngMocks.get(SharedReplacementModule)).toBeDefined();
  });
});
