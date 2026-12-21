import { NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@NgModule({})
class TargetModule {}

/**
 * Changing the missing dependency policy cannot affect a complete module.
 * Check that ngMocks.faster reuses its compilation across a TestBed reset.
 * @see https://github.com/help-me-mom/ng-mocks/issues/2647
 */
describe('issue-2647:faster dependency checks', () => {
  ngMocks.faster();

  afterEach(() => {
    ngMocks.config({ onMockBuilderMissingDependency: null });
  });

  it('keeps a valid module when the missing dependency policy changes', async () => {
    let compilations = 0;
    const builder = MockBuilder(
      undefined,
      TargetModule,
    ).beforeCompileComponents(() => {
      compilations += 1;
    });
    await builder;

    TestBed.resetTestingModule();
    ngMocks.config({ onMockBuilderMissingDependency: 'warn' });
    await builder;

    expect(compilations).toBe(1);
  });
});
