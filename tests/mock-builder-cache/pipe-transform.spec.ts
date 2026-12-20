import { Pipe, PipeTransform } from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Pipe({ name: 'label', ['standalone' as never]: false })
class LabelPipe implements PipeTransform {
  public transform(value: string) {
    return 'source ' + value;
  }
}

/**
 * A pipe stub could lose its transform or retain an earlier method after a rebuild.
 * Check function, object and inherited transforms with separate configuration options.
 * Read a transform getter once per build and reuse the declaration while the method is unchanged.
 */
describe('MockBuilder:pipe transform', () => {
  it('uses the transform supplied in a partial pipe', async () => {
    await MockBuilder().mock(LabelPipe, {
      transform: (value: string) => 'stub ' + value,
    });
    expect(
      ngMocks.formatText(MockRender('{{ "input" | label }}')),
    ).toBe('stub input');
  });

  it('keeps an explicit configuration separate from the transform', async () => {
    await MockBuilder().mock(
      LabelPipe,
      { transform: (value: string) => 'stub ' + value },
      {},
    );
    expect(
      ngMocks.formatText(MockRender('{{ "input" | label }}')),
    ).toBe('stub input');
  });

  it('uses an inherited transform without treating the stub as options', async () => {
    class LabelStub {
      public transform(value: string) {
        return 'inherited ' + value;
      }
    }

    await MockBuilder().mock(LabelPipe, new LabelStub());
    expect(
      ngMocks.formatText(MockRender('{{ "input" | label }}')),
    ).toBe('inherited input');
  });

  it('updates the transform when the same stub changes between builds', async () => {
    const stub = { transform: (value: string) => 'first ' + value };
    const builder = MockBuilder().mock(LabelPipe, stub);
    builder.build();
    stub.transform = value => 'next ' + value;

    await builder;
    expect(
      ngMocks.formatText(MockRender('{{ "input" | label }}')),
    ).toBe('next input');
  });

  it('reads the current transform from an accessor only when building', async () => {
    let reads = 0;
    let transform = (value: string) => 'first ' + value;
    const builder = MockBuilder().mock(LabelPipe, {
      get transform() {
        reads += 1;
        return transform;
      },
    });
    expect(reads).toBe(0);
    builder.build();
    expect(reads).toBe(1);
    transform = value => 'next ' + value;

    await builder;
    expect(reads).toBe(2);
    expect(
      ngMocks.formatText(MockRender('{{ "input" | label }}')),
    ).toBe('next input');
  });

  it('reuses the pipe declaration while its transform is unchanged', () => {
    const builder = MockBuilder().mock(LabelPipe, {
      transform: (value: string) => 'first ' + value,
    });
    const first = builder.build();
    const second = builder.build();
    expect(first.declarations!.length).toBe(1);
    expect(second.declarations![0]).toBe(first.declarations![0]);
  });

  it('keeps the function form of the transform', async () => {
    await MockBuilder().mock(
      LabelPipe,
      (value: string) => 'direct ' + value,
    );
    expect(
      ngMocks.formatText(MockRender('{{ "input" | label }}')),
    ).toBe('direct input');
  });
});
