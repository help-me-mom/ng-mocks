import { Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class MissingService {}

@NgModule({})
class TargetModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/2647
describe('issue-2647:cached missing dependencies', () => {
  afterEach(() => {
    ngMocks.config({ onMockBuilderMissingDependency: null });
  });

  it('reports a missing dependency after restoring the default policy', () => {
    ngMocks.config({
      onMockBuilderMissingDependency: 'i-know-but-disable',
    });
    const builder = MockBuilder(undefined, TargetModule).keep(
      MissingService,
    );
    builder.build();

    ngMocks.config({ onMockBuilderMissingDependency: null });
    let message = '';
    try {
      builder.build();
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toContain(
      `MockBuilder has found a missing dependency: ${MissingService.name}`,
    );
  });

  it('warns when a new builder enables warnings for a cached module', () => {
    ngMocks.config({
      onMockBuilderMissingDependency: 'i-know-but-disable',
    });
    MockBuilder(undefined, TargetModule).keep(MissingService).build();

    const warnings: string[] = [];
    const warn = console.warn;
    try {
      console.warn = (message: string) => {
        warnings.push(message);
      };
      ngMocks.config({ onMockBuilderMissingDependency: 'warn' });
      MockBuilder(undefined, TargetModule)
        .keep(MissingService)
        .build();
    } finally {
      console.warn = warn;
    }
    expect(warnings.length).toBe(1);
    expect(warnings[0]).toContain(
      `MockBuilder has found a missing dependency: ${MissingService.name}`,
    );
  });

  it('reuses the module when the missing dependency policy stays the same', () => {
    ngMocks.config({
      onMockBuilderMissingDependency: 'i-know-but-disable',
    });
    const builder = MockBuilder(undefined, TargetModule).keep(
      MissingService,
    );
    const first = builder.build();
    const second = builder.build();

    expect(second.providers![0]).toBe(first.providers![0]);
  });
});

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
