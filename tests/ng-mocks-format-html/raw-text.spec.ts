import { ElementRef } from '@angular/core';

import { ngMocks } from 'ng-mocks';

/**
 * Comment markers and tag-like text can be literal content in HTML.
 * Check text preservation and whitespace handling across raw text, SVG
 * and transitions back to HTML.
 */
describe('ng-mocks-format-html:raw text', () => {
  it('keeps the text and the next element after a literal comment opening', () => {
    const html =
      '<textarea title=">"><!-- draft</textarea> <b>next</b>';
    expect(ngMocks.formatHtml(html)).toBe(
      '<textarea title=">"><!-- draft</textarea><b>next</b>',
    );
  });

  it('distinguishes literal markers in a title from comments between elements', () => {
    const html =
      '<TITLE><!-- keep --></title> <!-- strip --> <p>body</p>';
    expect(ngMocks.formatHtml(html)).toBe(
      '<TITLE><!-- keep --></title><p>body</p>',
    );
  });

  it('preserves tag-like text inside a script and still collapses whitespace', () => {
    const html =
      '<script>const text = "<b>   </b><!-- keep -->";</script> <!-- strip -->';
    expect(ngMocks.formatHtml(html)).toBe(
      '<script>const text = "<b> </b><!-- keep -->";</script>',
    );
  });

  it('preserves CSS text in both element modes', () => {
    const style = document.createElement('style');
    style.textContent = 'a::before { content: "<!-- keep -->"; }';
    expect(ngMocks.formatHtml(style)).toBe(
      'a::before { content: "<!-- keep -->"; }',
    );
    expect(ngMocks.formatHtml(style, true)).toBe(
      '<style>a::before { content: "<!-- keep -->"; }</style>',
    );
  });

  it('removes comments from an SVG title in both element modes', () => {
    const host = document.createElement('div');
    host.innerHTML = '<svg><title><!-- binding -->Save</title></svg>';
    expect(ngMocks.formatHtml(host)).toBe(
      '<svg><title>Save</title></svg>',
    );
    expect(
      ngMocks.formatHtml(new ElementRef(host.querySelector('svg')!)),
    ).toBe('<title>Save</title>');
    const title = host.querySelector('title')!;
    expect(title.firstChild!.nodeType).toBe(8);
    expect(ngMocks.formatHtml(title)).toBe('Save');
    expect(ngMocks.formatHtml(title, true)).toBe(
      '<title>Save</title>',
    );
  });

  it('returns to HTML after a self-closing SVG icon', () => {
    const html =
      '<svg aria-hidden="true"/><textarea><!-- draft</textarea><b>next</b>';
    expect(ngMocks.formatHtml(html)).toBe(html);
  });

  it('keeps SVG context after a self-closing foreign object', () => {
    const html =
      '<svg><foreignObject/><title><!-- binding -->Save</title></svg>';
    expect(ngMocks.formatHtml(html)).toBe(
      '<svg><foreignObject/><title>Save</title></svg>',
    );
  });

  it('ignores a self-closing marker in an SVG attribute', () => {
    const html =
      '<svg aria-label="/>"><title><!-- binding -->Save</title></svg>';
    expect(ngMocks.formatHtml(html)).toBe(
      '<svg aria-label="/>"><title>Save</title></svg>',
    );
  });

  it('keeps literal text in an HTML editor inside SVG', () => {
    const html =
      '<svg><foreignObject><textarea><!-- keep --></textarea></foreignObject></svg>';
    expect(ngMocks.formatHtml(html)).toBe(html);
  });

  it('keeps literal text up to the end of an unfinished editor', () => {
    expect(ngMocks.formatHtml('<textarea>edit <!-- this')).toBe(
      '<textarea>edit <!-- this',
    );
  });

  it('leaves real comments inside a similarly named custom element out of the result', () => {
    expect(
      ngMocks.formatHtml(
        '<textarea-label><!-- strip -->editor</textarea-label>',
      ),
    ).toBe('<textarea-label>editor</textarea-label>');
  });
});
