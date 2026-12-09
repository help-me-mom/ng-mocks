import { NgModule, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'wrapperProvider',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ProviderPipe implements PipeTransform {
  public transform(): string {
    return 'real provider';
  }
}

@Pipe({
  name: 'otherSibling',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class OtherPipe implements PipeTransform {
  public transform(): string {
    return 'other sibling';
  }
}

@NgModule({ declarations: [ProviderPipe, OtherPipe] })
class KeptModule {}

@NgModule({})
class SharedModule {}

const sharedWithProviders = {
  ngModule: SharedModule,
  providers: [ProviderPipe],
};

@NgModule({ imports: [sharedWithProviders] })
class WithProvidersModule {}

@NgModule({ imports: [SharedModule] })
class WithoutProvidersModule {}

@NgModule({ imports: [KeptModule, sharedWithProviders] })
class FirstModule {}

@NgModule({
  imports: [FirstModule, WithProvidersModule, WithoutProvidersModule],
})
class SiblingModule {}

@NgModule({
  imports: [WithProvidersModule],
  providers: [ProviderPipe, OtherPipe],
})
class WithProvidersProbe {}

@NgModule({
  imports: [WithoutProvidersModule],
  providers: [ProviderPipe],
})
class WithoutProvidersProbe {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('MockModule:cached wrapper resolutions', () => {
  beforeEach(() => {
    ngMocks.globalKeep(KeptModule);
    // The wrapper reads ProviderPipe from the kept import. Only that pipe belongs to the wrapper.
    MockModule(FirstModule);
    // Both siblings first encounter the shared import through the cached module.
    MockModule(SiblingModule);
  });

  afterEach(() => ngMocks.globalWipe(KeptModule));

  it('reuses the provider selected by a shared ModuleWithProviders import', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(WithProvidersProbe)],
    });

    expect(ngMocks.findInstance(ProviderPipe).transform()).toBe(
      'real provider',
    );
    expect(
      ngMocks.findInstance(OtherPipe).transform(),
    ).toBeUndefined();
  });

  it('keeps wrapper-only provider choices out of the bare module', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(WithoutProvidersProbe)],
    });

    expect(
      ngMocks.findInstance(ProviderPipe).transform(),
    ).toBeUndefined();
  });
});
