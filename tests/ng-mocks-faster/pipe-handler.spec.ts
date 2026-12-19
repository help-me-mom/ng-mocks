import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'target',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  public transform(value: string): string {
    return `real:${value}`;
  }
}

describe('ngMocks.faster:pipe handler', () => {
  ngMocks.faster();

  it('reuses the testing module for the same pipe handler', async () => {
    let compilations = 0;
    const onCompile = () => {
      compilations += 1;
    };
    const transform = (value: string) => `mock:${value}`;
    await MockBuilder()
      .mock(TargetPipe, transform)
      .beforeCompileComponents(onCompile);
    TestBed.resetTestingModule();

    // A beforeEach can create a new builder with the same handler.
    await MockBuilder()
      .mock(TargetPipe, transform)
      .beforeCompileComponents(onCompile);
    expect(compilations).toBe(1);
    const fixture = MockRender("{{ 'value' | target }}");
    expect(ngMocks.formatText(fixture)).toBe('mock:value');
  });

  it('renders the new result when the pipe handler changes', async () => {
    await MockBuilder().mock(TargetPipe, value => `first:${value}`);
    const first = MockRender("{{ 'value' | target }}");
    expect(ngMocks.formatText(first)).toBe('first:value');
    TestBed.resetTestingModule();

    await MockBuilder().mock(TargetPipe, value => `second:${value}`);
    const second = MockRender("{{ 'value' | target }}");
    expect(ngMocks.formatText(second)).toBe('second:value');
  });
});
