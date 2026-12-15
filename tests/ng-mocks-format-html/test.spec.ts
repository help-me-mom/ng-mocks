import { ElementRef } from '@angular/core';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-format-html', () => {
  it('formats a native form with a control named debugElement', () => {
    const form = document.createElement('form');
    form.innerHTML = '<input name="debugElement"><span>value</span>';

    expect(ngMocks.formatHtml(form)).toBe(
      '<input name="debugElement"><span>value</span>',
    );
  });

  it('reads form markup when controls shadow the HTML properties', () => {
    const form = document.createElement('form');
    const content =
      '<input name="innerHTML"><input name="outerHTML">';
    form.innerHTML = content;

    expect(ngMocks.formatHtml(form)).toBe(content);
    expect(ngMocks.formatHtml(form, true)).toBe(
      '<form>' + content + '</form>',
    );
  });

  it('escapes native text and omits comments in a mixed array', () => {
    const text = document.createTextNode('<b>literal</b>');
    const comment = document.createComment('hidden');

    expect(ngMocks.formatHtml(text)).toBe(
      '&lt;b&gt;literal&lt;/b&gt;',
    );
    expect(ngMocks.formatHtml(comment)).toBe('');
    expect(
      ngMocks.formatHtml(['<b>html</b>', text, comment]),
    ).toEqual(['<b>html</b>', '&lt;b&gt;literal&lt;/b&gt;', '']);
  });

  it('formats the native element of an ElementRef in both modes', () => {
    const element = document.createElement('div');
    element.textContent = 'a & b';
    const ref = new ElementRef(element);

    expect(ngMocks.formatHtml(ref)).toBe('a &amp; b');
    expect(ngMocks.formatHtml(ref, true)).toBe(
      '<div>a &amp; b</div>',
    );
  });

  it('formats nodes', () => {
    const fixture = MockRender(`
      <ng-container><!-- --> &lt; <!-- --></ng-container>
      <div>b1</div>
      <!-- -->
      <div> b2 <!-- 1 --> </div>
      &gt; <!-- 2 -->
      <div>
        <span><!-- -->  d1 <!-- --> </span> <!-- 3 -->
        <span><!-- -->  d2 <!-- --> </span>
      </div>
      &amp;
    `);

    // single
    {
      const expected =
        '&lt; <div>b1</div><div> b2 </div> &gt; <div><span> d1 </span><span> d2 </span></div> &amp;';
      expect(ngMocks.formatHtml(fixture)).toEqual(expected);
      expect(ngMocks.formatHtml(fixture.debugElement)).toEqual(
        expected,
      );
      expect(ngMocks.formatHtml(fixture.nativeElement)).toEqual(
        expected,
      );
    }

    // direct
    {
      expect(
        ngMocks
          .formatHtml(fixture.debugElement.childNodes)
          .filter(v => v.trim()),
      ).toEqual([
        '&lt;',
        'b1',
        'b2',
        '&gt;',
        '<span> d1 </span><span> d2 </span>',
        '&amp;',
      ]);
      expect(
        ngMocks
          .formatHtml(fixture.debugElement.childNodes, true)
          .filter(v => v.trim()),
      ).toEqual([
        ' &lt; ',
        '<div>b1</div>',
        '<div> b2 </div>',
        ' &gt; ',
        '<div><span> d1 </span><span> d2 </span></div>',
        ' &amp; ',
      ]);
    }

    // arrays
    {
      expect(
        ngMocks
          .formatHtml(ngMocks.findAll('div'), true)
          .filter(v => v.trim()),
      ).toEqual([
        '<div>b1</div>',
        '<div> b2 </div>',
        '<div><span> d1 </span><span> d2 </span></div>',
      ]);
    }

    // nested arrays as strings
    {
      expect(
        ngMocks.formatHtml([ngMocks.findAll('div') as any]),
      ).toEqual([
        '<div>b1</div><div> b2 </div><div><span> d1 </span><span> d2 </span></div>',
      ]);
    }
  });

  it('formats each nested element once alongside its container anchors', () => {
    const fixture = MockRender(
      '<div><ng-container #row><span>first</span><ng-container #cell><b>second</b></ng-container>last</ng-container></div>',
    );
    const parent = ngMocks.find(fixture, 'div');
    const row = ngMocks.reveal(fixture, '#row');

    expect(ngMocks.formatHtml(row)).toBe(
      '<span>first</span><b>second</b>last',
    );
    expect(ngMocks.formatHtml([row])).toEqual([
      '<span>first</span><b>second</b>last',
    ]);
    expect(ngMocks.formatHtml(parent.childNodes, true).join('')).toBe(
      '<span>first</span><b>second</b>last',
    );
    expect(ngMocks.formatHtml([parent.childNodes as never])).toEqual([
      '<span>first</span><b>second</b>last',
    ]);
  });

  it('keeps the markup of separately selected containers', () => {
    const fixture = MockRender(
      '<div><ng-container #row>first<ng-container #cell><b>second</b></ng-container>last</ng-container></div>',
    );
    const row = ngMocks.reveal(fixture, '#row');
    const cell = ngMocks.reveal(fixture, '#cell');

    expect(ngMocks.formatHtml([row, cell])).toEqual([
      'first<b>second</b>last',
      '<b>second</b>',
    ]);
  });

  it('keeps spaces around escaped text inside a nested container', () => {
    const fixture = MockRender(
      '<div><ng-container #row>first<ng-container #cell>{{ middle }}</ng-container>last</ng-container></div>',
      { middle: '  &  ' },
    );

    expect(ngMocks.formatHtml(ngMocks.reveal(fixture, '#cell'))).toBe(
      '&amp;',
    );
    expect(ngMocks.formatHtml(ngMocks.reveal(fixture, '#row'))).toBe(
      'first &amp; last',
    );
  });

  it('handles undefined', () => {
    expect(ngMocks.formatHtml(undefined as any)).toEqual('');
  });

  it('handles unknown', () => {
    expect(ngMocks.formatHtml({} as any)).toEqual('');
  });

  it('handles text nodes', () => {
    // inner
    expect(
      ngMocks.formatHtml({
        nodeName: '#text',
        wholeText: ' test ',
      } as never),
    ).toEqual('test');

    // outer
    expect(
      ngMocks.formatHtml(
        {
          nodeName: '#text',
          wholeText: ' test ',
        } as never,
        true,
      ),
    ).toEqual(' test ');
  });
});
