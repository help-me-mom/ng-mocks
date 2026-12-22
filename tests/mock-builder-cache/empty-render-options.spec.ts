import {
  Directive,
  Injectable,
  Pipe,
  PipeTransform,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[showContent]',
  ['standalone' as never]: false,
})
class ShowContent {}

@Injectable()
class Base {}

@Directive({
  selector: '[showOptions]',
  ['standalone' as never]: false,
})
class ShowOptions extends Base {}

@Pipe({ name: 'label', ['standalone' as never]: false })
class LabelPipe implements PipeTransform {
  public transform(value: string) {
    return 'source ' + value;
  }
}

/**
 * Empty options can be mistaken for an instance stub.
 * A later configuration must replace the old one and remain live until the builder runs.
 */
describe('MockBuilder:empty render options', () => {
  it('uses the transform added to an initially empty partial pipe', async () => {
    const stub: Partial<LabelPipe> = {};
    const builder = MockBuilder().mock(LabelPipe, stub);
    builder.build();
    stub.transform = value => 'next ' + value;
    await builder;
    expect(
      ngMocks.formatText(MockRender('{{ "input" | label }}')),
    ).toBe('next input');
  });

  it('clears an earlier render option on the same builder', async () => {
    await MockBuilder()
      .mock(ShowContent, { render: true })
      .mock(ShowContent, {});
    expect(
      ngMocks.formatText(
        MockRender('<div *showContent>visible</div>'),
      ),
    ).toBe('');
  });

  it('clears render options on a directive that inherits from an injectable', async () => {
    await MockBuilder()
      .mock(ShowOptions, { render: true })
      .mock(ShowOptions, {});
    expect(
      ngMocks.formatText(
        MockRender('<div *showOptions>visible</div>'),
      ),
    ).toBe('');
  });

  it('uses the render option added before rebuilding', async () => {
    const options: { render?: boolean } = {};
    const builder = MockBuilder().mock(ShowContent, options);
    builder.build();
    options.render = true;
    await builder;
    expect(
      ngMocks.formatText(
        MockRender('<div *showContent>visible</div>'),
      ),
    ).toBe('visible');
  });
});
