import { NgModule, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'inheritedProvider',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ProviderPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

@NgModule({ declarations: [ProviderPipe] })
class LeafModule {}

@NgModule({ imports: [LeafModule] })
class CachedModule {}

@NgModule({ imports: [LeafModule, CachedModule] })
class SiblingModule {}

@NgModule({})
class DependencyModule {}

@NgModule({
  imports: [DependencyModule],
  providers: [{ provide: ProviderPipe, useValue: false }],
})
class RecipeModule {}

@NgModule({ imports: [CachedModule, RecipeModule] })
class TargetModule {}

@NgModule({
  imports: [
    CachedModule,
    {
      ngModule: RecipeModule,
      providers: [
        { provide: ProviderPipe, useValue: DependencyModule },
      ],
    },
  ],
})
class WrapperModule {}

describe('ng-mocks-global-keep:inherited provider recipe', () => {
  afterEach(() => {
    ngMocks.globalWipe(LeafModule);
    ngMocks.globalWipe(RecipeModule);
    ngMocks.globalWipe(DependencyModule);
    ngMocks.globalWipe(ProviderPipe);
  });

  it('keeps the provider value when a sibling reuses its pipe declaration', () => {
    ngMocks.globalKeep(LeafModule);
    ngMocks.globalKeep(RecipeModule);
    // Rebuilding this import also rebuilds the kept module's provider metadata.
    ngMocks.globalMock(DependencyModule);
    MockModule(SiblingModule);

    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    expect(ngMocks.get<ProviderPipe | false>(ProviderPipe)).toBe(
      false,
    );
  });

  it('remaps a declaration inside an inherited wrapper provider value', () => {
    ngMocks.globalKeep(LeafModule);
    ngMocks.globalKeep(RecipeModule);
    ngMocks.globalMock(DependencyModule);
    MockModule(SiblingModule);

    const target = MockModule(WrapperModule);
    const dependency = MockModule(DependencyModule);
    TestBed.configureTestingModule({ imports: [target] });

    expect(dependency).not.toBe(DependencyModule);
    expect(
      ngMocks.get<ProviderPipe | typeof DependencyModule>(
        ProviderPipe,
      ),
    ).toBe(dependency);
  });

  it('uses the explicitly mocked pipe in the kept module', () => {
    ngMocks.globalKeep(LeafModule);
    ngMocks.globalKeep(RecipeModule);
    ngMocks.globalMock(DependencyModule);
    ngMocks.globalMock(ProviderPipe);
    MockModule(SiblingModule);

    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });

    expect(
      ngMocks.get(ProviderPipe).transform('value'),
    ).toBeUndefined();
  });
});
