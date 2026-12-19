import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-format-html:selection', () => {
  it('keeps the markup of an element also selected on its own', () => {
    const fixture = MockRender(
      '<div><ng-container #row>first<span>second</span>last</ng-container></div>',
    );
    const row = ngMocks.reveal(fixture, '#row');
    const cell = ngMocks.find(fixture, 'span');

    expect(ngMocks.formatHtml([row, cell], true)).toEqual([
      'first<span>second</span>last',
      '<span>second</span>',
    ]);
  });

  it('keeps a single child when selecting nodes from different parents', () => {
    const fixture = MockRender(
      '<div><ng-container #cell><b>second</b></ng-container></div><aside>extra</aside>',
    );
    const cell = ngMocks.reveal(fixture, '#cell');
    const content = ngMocks.find(fixture, 'b');
    const extra = ngMocks.find(fixture, 'aside');
    expect(ngMocks.formatHtml([cell, content, extra])).toEqual([
      '<b>second</b>',
      'second',
      'extra',
    ]);
  });
});
