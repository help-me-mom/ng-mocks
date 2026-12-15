import { ElementRef } from '@angular/core';

import { MockRender, ngMocks } from 'ng-mocks';

describe('ng-mocks-format-text', () => {
  it('reads form text when a control is named textContent', () => {
    const form = document.createElement('form');
    form.innerHTML =
      '<input name="textContent"><span>one &amp; two</span>';

    expect(ngMocks.formatText(form)).toBe('one & two');
    expect(ngMocks.formatText(new ElementRef(form))).toBe(
      'one & two',
    );
  });

  it('extracts text from an HTML string with comments and entities', () => {
    const html =
      '  <b title="a > b">first</b> <!-- hidden --> &amp; second  ';

    expect(ngMocks.formatText(html)).toBe('first & second');
    expect(ngMocks.formatText(html, true)).toBe(' first & second ');
  });

  it('formats each HTML string in an array once', () => {
    const html = [
      '<div>   </div>',
      '<i>&lt;b&gt;</i>',
      '1 < 2',
      '<!-- hidden -->',
    ];

    expect(ngMocks.formatText(html)).toEqual([
      '',
      '<b>',
      '1 < 2',
      '',
    ]);
  });

  it('distinguishes HTML from literal text in a mixed array', () => {
    const text = document.createTextNode('<b>literal</b> &amp;');
    const comment = document.createComment('hidden');

    expect(ngMocks.formatText(text)).toBe('<b>literal</b> &amp;');
    expect(ngMocks.formatText(comment)).toBe('');
    expect(
      ngMocks.formatText(['<b>html</b>', text, comment]),
    ).toEqual(['html', '<b>literal</b> &amp;', '']);
  });

  it('keeps literal markup when joining text in a container', () => {
    const fixture = MockRender(
      '<div><ng-container #row><span>{{ first }}</span>{{ second }}</ng-container></div>',
      { first: '<b>literal</b> ', second: '&amp;' },
    );

    expect(ngMocks.formatText(ngMocks.find(fixture, 'div'))).toBe(
      '<b>literal</b> &amp;',
    );
    expect(ngMocks.formatText(ngMocks.reveal(fixture, '#row'))).toBe(
      '<b>literal</b> &amp;',
    );
  });

  it('formats native text and comment nodes in ElementRefs', () => {
    const text = new ElementRef(
      document.createTextNode('  a   & b  '),
    );
    const comment = new ElementRef(document.createComment('hidden'));

    expect(ngMocks.formatText([text, comment])).toEqual([
      'a & b',
      '',
    ]);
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
      const expected = '< b1 b2 > d1 d2 &';
      expect(ngMocks.formatText(fixture)).toEqual(expected);
      expect(ngMocks.formatText(fixture, true)).toEqual(expected);
      expect(ngMocks.formatText(fixture.debugElement)).toEqual(
        expected,
      );
      expect(ngMocks.formatText(fixture.nativeElement)).toEqual(
        expected,
      );
    }

    // direct
    {
      expect(
        ngMocks
          .formatText(fixture.debugElement.childNodes)
          .filter(v => v.trim()),
      ).toEqual(['<', 'b1', 'b2', '>', 'd1 d2', '&']);
      expect(
        ngMocks
          .formatText(fixture.debugElement.childNodes, true)
          .filter(v => v.trim()),
      ).toEqual([' < ', 'b1', 'b2', ' > ', 'd1 d2', ' & ']);
    }

    // arrays
    {
      expect(
        ngMocks
          .formatText(ngMocks.findAll('div'))
          .filter(v => v.trim()),
      ).toEqual(['b1', 'b2', 'd1 d2']);
    }

    // nested arrays as strings
    {
      expect(
        ngMocks.formatText([ngMocks.findAll('div') as never]),
      ).toEqual(['b1b2d1 d2']);
    }
  });

  it('counts elements in a flat list of container children once', () => {
    const fixture = MockRender(
      '<div><ng-container #row><span>first</span><ng-container #cell><b>second</b></ng-container>last</ng-container></div>',
    );
    const parent = ngMocks.find(fixture, 'div');
    const row = ngMocks.reveal(fixture, '#row');

    expect(ngMocks.formatText(row)).toBe('firstsecondlast');
    expect(ngMocks.formatText([row])).toEqual(['firstsecondlast']);
    expect(ngMocks.formatText(parent.childNodes).join('')).toBe(
      'firstsecondlast',
    );
    expect(ngMocks.formatText([parent.childNodes as never])).toEqual([
      'firstsecondlast',
    ]);
  });

  it('formats separately selected containers with their own content', () => {
    const fixture = MockRender(
      '<div><ng-container #row>first<ng-container #cell>second</ng-container>last</ng-container></div><aside>extra</aside>',
    );
    const row = ngMocks.reveal(fixture, '#row');
    const cell = ngMocks.reveal(fixture, '#cell');

    expect(ngMocks.formatText([row, cell])).toEqual([
      'firstsecondlast',
      'second',
    ]);
    expect(
      ngMocks.formatText([row, cell, ngMocks.find(fixture, 'aside')]),
    ).toEqual(['firstsecondlast', 'second', 'extra']);
  });

  it('keeps text once after filtering other siblings from a flat list', () => {
    const fixture = MockRender(
      '<div><ng-container>first</ng-container><span>skip</span></div>',
    );
    const nodes = ngMocks
      .find(fixture, 'div')
      .childNodes.filter(node => node.nativeNode.nodeName !== 'SPAN');

    expect(ngMocks.formatText(nodes).join('')).toBe('first');
  });

  it('keeps spaces between adjacent elements in a container', () => {
    const fixture = MockRender(
      '<div><ng-container #row><span>{{ first }}</span><span>{{ second }}</span></ng-container></div>',
      { first: ' first ', second: 'second ' },
    );
    const row = ngMocks.reveal(fixture, '#row');
    const parent = ngMocks.find(fixture, 'div');

    expect(ngMocks.formatText(parent)).toBe('first second');
    expect(ngMocks.formatText(row)).toBe('first second');
    expect(
      ngMocks.formatText(ngMocks.findAll(fixture, 'span')),
    ).toEqual(['first', 'second']);
  });

  it('normalizes whitespace after joining nested container content', () => {
    const fixture = MockRender(
      '<div><ng-container #row><span>first</span><ng-container #cell><span>{{ middle }}</span></ng-container><span>last</span></ng-container></div>',
      { middle: '  middle  ' },
    );

    expect(ngMocks.formatText(ngMocks.reveal(fixture, '#cell'))).toBe(
      'middle',
    );
    expect(ngMocks.formatText(ngMocks.reveal(fixture, '#row'))).toBe(
      'first middle last',
    );
  });

  it('handles null as an empty string', () => {
    expect(ngMocks.formatText(null as never)).toEqual('');
  });

  it('handles broken html nodes as an empty string', () => {
    expect(
      ngMocks.formatText({
        nativeNode: {
          innerHTML: 'fake',
          nodeName: 'DIV',
        },
      }),
    ).toEqual('');
  });
});
