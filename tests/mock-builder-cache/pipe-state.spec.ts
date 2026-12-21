import { Pipe, PipeTransform } from '@angular/core';

import {
  MockBuilder,
  MockInstance,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Pipe({ name: 'stateful', ['standalone' as never]: false })
class LabelPipe implements PipeTransform {
  public prefix = 'source ';

  public transform(value: string) {
    return this.prefix + value;
  }
}

/**
 * Treating a partial pipe as options could discard fields that transform reads through this.
 * Check field overrides with default and inherited transforms, including changes between builds.
 * MockInstance must customize the pipe without modifying the supplied stub.
 */
describe('MockBuilder:pipe state', () => {
  MockInstance.scope();
  afterEach(() => ngMocks.defaultMock(LabelPipe));

  it('respects inherited dependency settings without using them as pipe fields', () => {
    class Options {
      public get dependency() {
        return true;
      }
    }

    const metadata = MockBuilder()
      .mock(LabelPipe, new Options())
      .build();
    expect(metadata.declarations).toEqual([]);
  });

  it('uses a field-only stub with the default transform', async () => {
    ngMocks.defaultMock(LabelPipe, instance => ({
      transform: (value: string) => instance.prefix + value,
    }));

    await MockBuilder().mock(LabelPipe, { prefix: 'field ' });
    const fixture = MockRender('{{ "input" | stateful }}');
    expect(ngMocks.formatText(fixture)).toBe('field input');
  });

  it('keeps a field-only stub separate from explicit configuration', async () => {
    ngMocks.defaultMock(LabelPipe, instance => ({
      transform: (value: string) => instance.prefix + value,
    }));

    await MockBuilder().mock(LabelPipe, { prefix: 'field ' }, {});
    const fixture = MockRender('{{ "input" | stateful }}');
    expect(ngMocks.formatText(fixture)).toBe('field input');
  });

  it('applies explicit fields after the pipe defaults', async () => {
    ngMocks.defaultMock(LabelPipe, () => ({ prefix: 'default ' }));
    const stub = {
      prefix: 'local ',
      transform(value: string) {
        return this.prefix + value;
      },
    };

    await MockBuilder().mock(LabelPipe, stub);
    const fixture = MockRender('{{ "input" | stateful }}');
    expect(ngMocks.formatText(fixture)).toBe('local input');
  });

  it('lets MockInstance customize the receiver without changing the stub', async () => {
    const stub = {
      prefix: 'local ',
      transform(value: string) {
        return this.prefix + value;
      },
    };
    await MockBuilder().mock(LabelPipe, stub);
    MockInstance(LabelPipe, 'prefix', 'instance ');

    const fixture = MockRender('{{ "input" | stateful }}');
    expect(ngMocks.formatText(fixture)).toBe('instance input');
    expect(stub.prefix).toBe('local ');
  });

  it('uses the supplied fields when the transform reads its receiver', async () => {
    const stub = {
      prefix: 'stub ',
      transform(value: string) {
        return this.prefix + value;
      },
    };
    await MockBuilder().mock(LabelPipe, stub);
    const fixture = MockRender('{{ "input" | stateful }}');
    expect(ngMocks.formatText(fixture)).toBe('stub input');
  });

  it('applies instance fields to inherited transform methods', async () => {
    class LabelStub {
      public prefix = 'inherited ';

      public transform(value: string) {
        return this.prefix + value;
      }
    }

    await MockBuilder().mock(LabelPipe, new LabelStub(), {});
    const fixture = MockRender('{{ "input" | stateful }}');
    expect(ngMocks.formatText(fixture)).toBe('inherited input');
  });

  it('uses the current field when the same builder is used after a change', async () => {
    const stub = {
      prefix: 'first ',
      transform(value: string) {
        return this.prefix + value;
      },
    };
    const builder = MockBuilder().mock(LabelPipe, stub);
    builder.build();
    stub.prefix = 'second ';

    await builder;
    const fixture = MockRender('{{ "input" | stateful }}');
    expect(ngMocks.formatText(fixture)).toBe('second input');
  });
});
