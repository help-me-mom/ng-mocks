import { Pipe, PipeTransform } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Pipe({ name: 'caption', ['standalone' as never]: false })
class CaptionPipe implements PipeTransform {
  public transform(value: string) {
    return 'source ' + value;
  }
}

/**
 * An initially empty partial can receive its transform after setup.
 * Only the last partial registered for the pipe should affect a rebuild.
 */
describe('MockBuilder:replaced partials', () => {
  it('uses the second partial when both start empty', async () => {
    const first: Partial<CaptionPipe> = {};
    const second: Partial<CaptionPipe> = {};
    const builder = MockBuilder().mock(CaptionPipe, first);
    builder.build();
    builder.mock(CaptionPipe, second);
    first.transform = value => 'stale ' + value;
    second.transform = value => 'latest ' + value;

    await builder;
    const fixture = MockRender('{{ "label" | caption }}');
    expect(ngMocks.formatText(fixture)).toBe('latest label');
  });
});
