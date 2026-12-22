import { MockRender, ngMocks } from 'ng-mocks';

/**
 * Selecting a container collects its text nodes separately from the parent element.
 * Both selections must serialize the same localized and escaped text as HTML.
 */
describe('ng-mocks-format-html:text entities', () => {
  it('keeps the nonbreaking space in a formatted price', () => {
    const nonBreakingSpace = '\u{A0}';
    const fixture = MockRender(
      '<div><ng-container #cell>{{ price }}</ng-container></div>',
      { price: '10' + nonBreakingSpace + '€' },
    );
    expect(ngMocks.formatHtml(ngMocks.find(fixture, 'div'))).toBe(
      '10&nbsp;€',
    );
    expect(ngMocks.formatHtml(ngMocks.reveal(fixture, '#cell'))).toBe(
      '10&nbsp;€',
    );
  });

  it('preserves quotes and escapes HTML delimiters in text', () => {
    const fixture = MockRender(
      '<div><ng-container #cell>{{ title }}</ng-container></div>',
      { title: `"Tom's" <tea & coffee>` },
    );
    const html = `"Tom's" &lt;tea &amp; coffee&gt;`;
    expect(ngMocks.formatHtml(ngMocks.find(fixture, 'div'))).toBe(
      html,
    );
    expect(ngMocks.formatHtml(ngMocks.reveal(fixture, '#cell'))).toBe(
      html,
    );
  });
});
