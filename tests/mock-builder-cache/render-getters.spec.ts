import {
  Component,
  ContentChild,
  Directive,
  TemplateRef,
} from '@angular/core';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[cacheRender]',
  ['standalone' as never]: false,
})
class TargetDirective {}

@Component({
  selector: 'cache-render',
  ['standalone' as never]: false,
  template: '',
})
class TargetComponent {
  @ContentChild('header', {} as never)
  public header?: TemplateRef<string>;
}

/**
 * Comparing render options could run a getter early and cache its first result.
 * Check that implicit values, context variables and named blocks stay lazy across builds.
 * Render the current context without reading a replaced getter.
 */
describe('MockBuilder:render getters', () => {
  afterEach(ngMocks.reset);

  it('keeps the current implicit value lazy when a previous value matched', async () => {
    let label = 'initial';
    let reads = 0;
    MockBuilder()
      .mock(TargetDirective, { render: { $implicit: label } })
      .build();
    await MockBuilder().mock(TargetDirective, {
      render: {
        get $implicit() {
          reads += 1;
          return label;
        },
      },
    });

    expect(reads).toBe(0);
    label = 'current';
    const fixture = MockRender(
      '<span *cacheRender="let value">{{value}}</span>',
    );
    expect(ngMocks.formatText(fixture)).toBe('current');
  });

  it('does not read the previous variables when selecting a new context', async () => {
    let reads = 0;
    MockBuilder()
      .mock(TargetDirective, {
        render: {
          variables: {
            get label() {
              reads += 1;
              return 'old';
            },
          },
        },
      })
      .build();
    await MockBuilder().mock(TargetDirective, {
      render: { variables: { label: 'new' } },
    });

    const fixture = MockRender(
      '<span *cacheRender="let value = label">{{value}}</span>',
    );
    expect(ngMocks.formatText(fixture)).toBe('new');
    expect(reads).toBe(0);
  });

  it('does not evaluate a named block when reusing the same options', async () => {
    let reads = 0;
    const builder = MockBuilder().mock(TargetComponent, {
      render: {
        get header() {
          reads += 1;
          return { $implicit: 'current' };
        },
      },
    });
    const first = builder.build();
    expect(builder.build().providers![0]).toBe(first.providers![0]);
    await builder;
    expect(reads).toBe(0);

    const fixture = MockRender(
      '<cache-render><ng-template #header let-label>{{label}}</ng-template></cache-render>',
    );
    expect(ngMocks.formatText(fixture)).toBe('current');
  });

  it('uses the new named block after its first result matched the cache', async () => {
    let label = 'first';
    MockBuilder()
      .mock(TargetComponent, {
        render: { header: { $implicit: label } },
      })
      .build();
    await MockBuilder().mock(TargetComponent, {
      render: {
        get header() {
          return { $implicit: label };
        },
      },
    });
    label = 'second';
    const fixture = MockRender(
      '<cache-render><ng-template #header let-value>{{value}}</ng-template></cache-render>',
    );
    expect(ngMocks.formatText(fixture)).toBe('second');
  });
});
