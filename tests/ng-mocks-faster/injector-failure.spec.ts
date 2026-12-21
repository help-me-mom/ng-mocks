import { EnvironmentInjector, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@NgModule({})
class BrokenModule {
  public constructor() {
    throw new Error('module setup failed');
  }
}

/**
 * ngMocks.faster tracks the injector after TestBed resolves a dependency.
 * If module creation fails there is no injector to track. Preserve the original error.
 */
describe('ngMocks.faster:injector creation failure', () => {
  ngMocks.faster();

  it('preserves the error when the module fails before the injector is ready', async () => {
    await MockBuilder(BrokenModule);
    expect(() => TestBed.inject(EnvironmentInjector)).toThrow(
      new Error('module setup failed'),
    );
  });
});
