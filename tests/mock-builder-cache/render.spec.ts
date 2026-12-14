import {
  Component,
  ContentChild,
  Directive,
  TemplateRef,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[cacheRender]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

@Component({
  selector: 'cache-render',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetComponent {
  @ContentChild('header', {} as never)
  public header?: TemplateRef<number>;

  @ContentChild('footer', {} as never)
  public footer?: TemplateRef<string>;
}

@Component({
  selector: 'named-blocks',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class NamedBlocksComponent {
  @ContentChild('variables', {} as never)
  public block?: TemplateRef<object>;

  @ContentChild('footer', {} as never)
  public footer?: TemplateRef<object>;
}

describe('MockBuilder:cached render options', () => {
  const namedBlocks = `<named-blocks>
    <ng-template #variables>hidden</ng-template>
    <ng-template #footer>visible</ng-template>
  </named-blocks>`;

  afterEach(ngMocks.reset);

  it('disables a block named variables after it was omitted', async () => {
    MockBuilder()
      .mock(NamedBlocksComponent, { render: { footer: true } })
      .build();
    await MockBuilder().mock(NamedBlocksComponent, {
      render: { variables: false, footer: true },
    });

    const fixture = MockRender(namedBlocks);
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('omits a disabled variables block when enabling another block', async () => {
    MockBuilder()
      .mock(NamedBlocksComponent, { render: { variables: false } })
      .build();
    await MockBuilder().mock(NamedBlocksComponent, {
      render: { footer: true },
    });

    const fixture = MockRender(namedBlocks);
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('skips a disabled block and renders its enabled sibling', async () => {
    await MockBuilder().mock(TargetComponent, {
      render: { header: false, footer: true },
    });

    const fixture = MockRender(
      `<cache-render>
        <ng-template #header>hidden</ng-template>
        <ng-template #footer>visible</ng-template>
      </cache-render>`,
    );
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('updates the implicit value when the sign of zero changes', async () => {
    MockBuilder()
      .mock(TargetComponent, { render: { header: { $implicit: 0 } } })
      .build();
    await MockBuilder().mock(TargetComponent, {
      render: { header: { $implicit: -0 } },
    });

    const fixture = MockRender(
      `<cache-render>
        <ng-template #header let-value>{{ 1 / value }}</ng-template>
      </cache-render>`,
    );
    expect(ngMocks.formatText(fixture)).toBe('-Infinity');
  });

  it('reuses the module when the implicit value remains NaN', () => {
    const first = MockBuilder()
      .mock(TargetComponent, {
        render: { header: { $implicit: NaN } },
      })
      .build();
    const second = MockBuilder()
      .mock(TargetComponent, {
        render: { header: { $implicit: NaN } },
      })
      .build();

    expect(second.providers![0]).toBe(first.providers![0]);
  });

  it('reuses a directive with the same NaN context outside a named block', () => {
    const first = MockBuilder()
      .mock(TargetDirective, { render: { $implicit: NaN } })
      .build();
    const second = MockBuilder()
      .mock(TargetDirective, { render: { $implicit: NaN } })
      .build();

    expect(second.providers![0]).toBe(first.providers![0]);
  });
});
