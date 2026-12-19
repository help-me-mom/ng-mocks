import {
  Inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

const LABELS = new InjectionToken('labels');

@Injectable()
class TargetService {
  public constructor(@Inject(LABELS) public labels: string[][]) {}
}

@NgModule({
  providers: [
    TargetService,
    { provide: LABELS, multi: true, useValue: ['first'] },
    { provide: LABELS, multi: true, useValue: ['second'] },
  ],
})
class TargetModule {}

// @see https://github.com/help-me-mom/ng-mocks/discussions/5537
describe('issue-5537:explicit', () => {
  it('keeps one array per explicit multi registration', async () => {
    const labels = ['edited'];
    await MockBuilder(undefined, TargetModule).mock(LABELS, labels);

    // Unlike an implicit mock, each explicit registration contributes one value.
    expect(ngMocks.get(LABELS)).toEqual([labels, labels]);
  });

  it('preserves the supplied instance in every slot of the injected array', async () => {
    const labels = ['edited'];
    await MockBuilder(TargetService, TargetModule).mock(
      LABELS,
      labels,
    );

    const entries = ngMocks.get(TargetService).labels;
    expect(ngMocks.get(LABELS)).toBe(entries);
    expect(entries.length).toBe(2);
    expect(entries[0]).toBe(labels);
    expect(entries[1]).toBe(labels);
  });
});
