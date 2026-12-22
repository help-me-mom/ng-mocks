import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

class Row {
  public readonly name = 'data';
}

@Pipe({ name: 'rowLabel', standalone: true })
class RowPipe implements PipeTransform {
  public label = 'data';

  public transform(value: string): string {
    this.label = value;
    return value;
  }
}

/**
 * Angular stores @let values alongside declarations when an embedded view reads them.
 * A value after a text node must not look like a local provider to a node lookup.
 */
describe('ng-mocks-find-instances:let values', () => {
  it('keeps a following local outside the preceding element', () => {
    TestBed.configureTestingModule({ imports: [RowPipe] });
    const fixture = MockRender(
      '<section><i></i>@let label = "outside" | rowLabel; <b>{{ label }}</b></section>',
    );
    const inner = ngMocks.find(fixture, 'i');
    expect(ngMocks.get(inner, RowPipe, undefined)).toBeUndefined();
    expect(
      ngMocks.findInstance(inner, RowPipe, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(inner, RowPipe)).toEqual([]);
    expect(ngMocks.findInstances(fixture, RowPipe).length).toBe(1);
    expect(
      ngMocks.get(ngMocks.find(fixture, 'section'), RowPipe).label,
    ).toBe('outside');
  });

  it('keeps only the attribute pipe on the preceding element', () => {
    TestBed.configureTestingModule({ imports: [RowPipe] });
    const fixture = MockRender(
      '<section><i [title]="\'inside\' | rowLabel"></i>@let label = "outside" | rowLabel; <b>{{ label }}</b></section>',
    );
    const inner = ngMocks.find(fixture, 'i');
    const pipe = ngMocks.get(inner, RowPipe);
    expect(pipe.label).toBe('inside');
    expect(ngMocks.findInstances(inner, RowPipe)).toEqual([pipe]);
    expect(ngMocks.findInstances(fixture, RowPipe).length).toBe(2);
  });
  it('keeps a pipe declared before a nested element out of that element', () => {
    TestBed.configureTestingModule({ imports: [RowPipe] });
    const fixture = MockRender(
      '@if (show) { @let label = "outside" | rowLabel; <span>{{label}}</span><aside><i>{{ "inside" | rowLabel }}</i></aside> }',
      { show: true },
    );
    const inner = ngMocks.find(fixture, 'i');
    expect(ngMocks.get(inner, RowPipe).label).toBe('inside');
    expect(ngMocks.findInstances(inner, RowPipe).length).toBe(1);
    expect(ngMocks.findInstances(fixture, RowPipe).length).toBe(2);
  });

  it('ignores a local template value read by a conditional view', () => {
    const fixture = MockRender(
      '<section>before @let item = row; @if (show) {<i>{{ item.name }}</i>}</section>',
      { row: new Row(), show: true },
    );
    const section = ngMocks.find(fixture, 'section');
    expect(ngMocks.formatText(section)).toContain('data');
    expect(section.injector.get(Row, null)).toBeNull();
    expect(ngMocks.get(section, Row, undefined)).toBeUndefined();
    expect(ngMocks.findInstances(section, Row)).toEqual([]);
  });

  it('finds the text pipe and ignores the pipe stored in a local array', () => {
    TestBed.configureTestingModule({ imports: [RowPipe] });
    const fixture = MockRender(
      '<section>before @let items = rows; {{ "rendered" | rowLabel }} @if (show) {<i>{{ items[0].label }}</i>}</section>',
      { rows: [new RowPipe()], show: true },
    );
    const section = ngMocks.find(fixture, 'section');
    expect(ngMocks.formatText(section)).toContain('data');
    const pipe = ngMocks.get(section, RowPipe);
    expect(pipe.label).toBe('rendered');
    expect(ngMocks.findInstances(section, RowPipe)).toEqual([pipe]);
  });
});
