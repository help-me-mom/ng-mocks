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

/**
 * The compiled module can retain a stale pipe transform.
 * Check reuse with the same function and a rebuild when the handler changes.
 */
describe('ngMocks.faster:pipe handler:stable pipe handler', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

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
});

describe('ngMocks.faster:pipe handler:changed pipe handler', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('renders the new result when the pipe handler changes', async () => {
    const builder = MockBuilder().mock(
      TargetPipe,
      value => `first:${value}`,
    );
    const compiled = await builder;
    const first = MockRender("{{ 'value' | target }}");
    expect(ngMocks.formatText(first)).toBe('first:value');
    TestBed.resetTestingModule();

    expect((await builder) === compiled).toBe(true);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    await MockBuilder().mock(TargetPipe, value => `second:${value}`);
    const second = MockRender("{{ 'value' | target }}");
    expect(ngMocks.formatText(second)).toBe('second:value');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(
      'ngMocks.faster has zero effect due to changes in testing module between runs',
    );
  });
});
