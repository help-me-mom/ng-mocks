import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockPipe, MockRender, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'itemLabel',
  pure: true,
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  public transform(item: { label: string }): string {
    return item.label;
  }
}

describe('mock-render-metadata:generated-purity', () => {
  afterEach(ngMocks.reset);

  it('applies the impure override to the real pipe', () => {
    TestBed.overridePipe(TargetPipe, {
      set: { name: 'itemLabel', pure: false },
    });
    TestBed.configureTestingModule({ declarations: [TargetPipe] });
    const item = { label: 'first' };
    const fixture = MockRender('{{ item | itemLabel }}', { item });
    expect(ngMocks.formatText(fixture)).toBe('first');

    // Only an impure pipe reads a change on the same input object.
    item.label = 'second';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('applies the impure override to the mock pipe', () => {
    TestBed.overridePipe(TargetPipe, {
      set: { name: 'itemLabel', pure: false },
    });
    TestBed.configureTestingModule({
      declarations: [MockPipe(TargetPipe, item => item.label)],
    });
    const item = { label: 'first' };
    const fixture = MockRender('{{ item | itemLabel }}', { item });
    expect(ngMocks.formatText(fixture)).toBe('first');

    item.label = 'second';
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('second');
  });

  it('refreshes a cached pipe and restores purity after reset', () => {
    const builder = MockBuilder().mock(
      TargetPipe,
      item => item.label,
    );
    builder.build();
    TestBed.overridePipe(TargetPipe, {
      set: { name: 'itemLabel', pure: false },
    });
    const active = builder.build();
    expect(builder.build().declarations![0]).toBe(
      active.declarations![0],
    );
    TestBed.configureTestingModule(active);
    const item = { label: 'first' };
    const first = MockRender('{{ item | itemLabel }}', { item });
    expect(ngMocks.formatText(first)).toBe('first');
    item.label = 'second';
    first.detectChanges();
    expect(ngMocks.formatText(first)).toBe('second');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(builder.build());
    const second = MockRender('{{ item | itemLabel }}', { item });
    expect(ngMocks.formatText(second)).toBe('second');
    item.label = 'third';
    second.detectChanges();
    expect(ngMocks.formatText(second)).toBe('second');
  });
});
