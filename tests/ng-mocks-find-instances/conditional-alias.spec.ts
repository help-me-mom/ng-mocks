import { MockRender, ngMocks } from 'ng-mocks';

class Row {
  public readonly name = 'data';
}

/**
 * Angular stores the value of an @if alias in the embedded view context.
 * It is template data and must stay out of provider lookups.
 */
describe('ng-mocks-find-instances:conditional alias', () => {
  it('ignores the object that the active block displays', () => {
    const fixture = MockRender(
      '@if (row; as item) {<i>{{ item.name }}</i>}',
      { row: new Row() },
    );
    expect(ngMocks.formatText(fixture)).toBe('data');
    expect(
      ngMocks.findInstance(fixture, Row, undefined),
    ).toBeUndefined();
    expect(ngMocks.findInstances(fixture, Row)).toEqual([]);
  });

  it('ignores a list displayed by a conditional block', () => {
    const fixture = MockRender(
      '@if (rows; as items) {<i>{{ items[0].name }}</i>}',
      { rows: [new Row()] },
    );
    expect(ngMocks.formatText(fixture)).toBe('data');
    expect(ngMocks.findInstances(fixture, Row)).toEqual([]);
  });
});
