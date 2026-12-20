import { inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder } from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class TargetDependency {
  public static constructed = 0;

  public constructor() {
    TargetDependency.constructed += 1;
  }

  public echo() {
    return 'real';
  }
}

@Injectable({ providedIn: 'root' })
class InjectService {
  public readonly fieldDependency = inject(TargetDependency);
  public readonly fieldValue = this.fieldDependency.echo();
  public readonly bodyValue: string;

  public constructor() {
    this.bodyValue = inject(TargetDependency).echo();
  }
}

/**
 * Configuring the root after selecting it could discard its dependency policy.
 * Check that unrelated options preserve both mocked inject() dependencies
 * and explicitly kept services.
 * @see https://github.com/help-me-mom/ng-mocks/issues/14899
 */
describe('issue-14899:root options', () => {
  beforeEach(() => {
    TargetDependency.constructed = 0;
  });

  it('still mocks inject dependencies after setting an export option', async () => {
    await MockBuilder(InjectService).keep(InjectService, {
      export: true,
    });

    const service = TestBed.inject(InjectService);
    expect(service.fieldDependency).toBe(
      TestBed.inject(TargetDependency),
    );
    expect(service.fieldValue).toBeUndefined();
    expect(service.bodyValue).toBeUndefined();
    expect(TargetDependency.constructed).toBe(0);
  });

  it('keeps an explicit dependency real after configuring the root', async () => {
    await MockBuilder(InjectService)
      .keep(InjectService, {})
      .keep(TargetDependency);

    const service = TestBed.inject(InjectService);
    expect(service.fieldDependency).toBe(
      TestBed.inject(TargetDependency),
    );
    expect(service.fieldValue).toBe('real');
    expect(service.bodyValue).toBe('real');
    expect(TargetDependency.constructed).toBe(1);
  });
});
