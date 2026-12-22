import { HtmlParser } from '@angular/compiler';
import { Component, DebugElement, Injector } from '@angular/core';
import { getTestBed } from '@angular/core/testing';
import { FormControl, NgControl } from '@angular/forms';

import { ngMocks } from '../mock-helper';

@Component({
  selector: 'classic-range',
  standalone: false,
  host: { '(focusout)': 'leave()' },
  template: '',
})
class RangeEditor {
  public touches = 0;
  public exits = 0;

  public leave(): void {
    this.exits += 1;
  }

  public onTouched(): void {
    this.touches += 1;
  }
}

/**
 * The root compiler uses Ivy. Supply the View Engine debug records
 * from the inner-control and deferred-focusout regressions here.
 * A default accessor and an editor binding share one blur listener.
 */
describe('mock-helper.touch:View Engine editor', () => {
  const bed = getTestBed() as { _compiler?: object };
  let original: object | undefined;
  let cache: Map<unknown, unknown>;
  let binding: {
    control: FormControl | null;
    valueAccessor: RangeEditor;
  };
  let editor: RangeEditor;
  let node: DebugElement;

  beforeEach(() => {
    original = bed._compiler;
    cache = new Map();
    editor = new RangeEditor();
    const host = document.createElement('classic-range');
    host.addEventListener('focusout', () => editor.leave());
    binding = {
      control: new FormControl('initial'),
      valueAccessor: editor,
    };
    const injector = Injector.create({
      providers: [{ provide: NgControl, useValue: binding }],
    });
    const first = {
      injector: { elDef: { element: { publicProviders: {} } } },
      nativeElement: document.createElement('input'),
      componentInstance: editor,
      providerTokens: [NgControl],
      listeners: [{ name: 'blur' }],
    };
    const second = {
      ...first,
      nativeElement: document.createElement('input'),
    };
    node = {
      nativeElement: host,
      componentInstance: editor,
      providerTokens: [NgControl, RangeEditor],
      listeners: [{ name: 'focusout' }],
      injector,
      queryAll: () => [first, second],
    } as unknown as DebugElement;
    bed._compiler = {
      _compiler: { _delegate: { _compiledTemplateCache: cache } },
    };
  });

  afterEach(() => {
    bed._compiler = original;
  });

  it('uses the editor callback for a nested explicit blur binding', () => {
    const htmlAst = new HtmlParser().parse(
      `<label>Start <input [formControl]="start" /></label>
       <label>End <input [formControl]="end" (blur)="onTouched()" /></label>`,
      'range.html',
    );
    cache.set(RangeEditor, { compMeta: { template: { htmlAst } } });

    ngMocks.touch(node);

    expect(editor.exits).toBe(1);
    expect(editor.touches).toBe(1);
  });

  it('leaves a deferred host in charge of edits with no template blur', () => {
    const htmlAst = new HtmlParser().parse(
      '<input [formControl]="start" /><input [formControl]="end" />',
      'range.html',
    );
    cache.set(RangeEditor, { compMeta: { template: { htmlAst } } });

    ngMocks.touch(node);

    expect(editor.exits).toBe(1);
    expect(editor.touches).toBe(0);
  });

  it('defers to the host before a form control is attached', () => {
    binding.control = null;
    const htmlAst = new HtmlParser().parse(
      '<input on-blur="onTouched()" />',
      'range.html',
    );
    cache.set(RangeEditor, { compMeta: { template: { htmlAst } } });

    ngMocks.touch(node);

    expect(editor.exits).toBe(1);
    expect(editor.touches).toBe(0);
  });

  it('releases the focused host only once on a legacy DOM', () => {
    // jsdom 13 accepts focus on a detached button. Modern browsers
    // ignore it, so simulate the resulting focus transfer here.
    const host: HTMLElement = node.nativeElement;
    host.tabIndex = 0;
    document.body.append(host);
    const events: string[] = [];
    host.addEventListener('blur', () => events.push('blur'));
    host.addEventListener('focusout', () => events.push('focusout'));
    try {
      host.focus();
      expect(document.activeElement === host).toBe(true);
      Object.defineProperty(host, 'getRootNode', {
        value: undefined,
      });
      spyOn(HTMLButtonElement.prototype, 'focus').and.callFake(
        function (this: HTMLButtonElement) {
          expect(this.isConnected).toBe(false);
          host.blur();
        },
      );

      ngMocks.touch(node);

      expect(events).toEqual(['blur', 'focusout']);
      expect(editor.exits).toBe(1);
      expect(document.activeElement === host).toBe(false);
    } finally {
      host.remove();
    }
  });

  it('keeps focusout when the compiled template is unavailable', () => {
    ngMocks.touch(node);
    cache.set(RangeEditor, { compMeta: { template: {} } });
    ngMocks.touch(node);

    expect(editor.exits).toBe(2);
    expect(editor.touches).toBe(0);
  });

  it('keeps focusout without a View Engine compiler cache', () => {
    bed._compiler = undefined;
    ngMocks.touch(node);
    bed._compiler = {};
    ngMocks.touch(node);
    bed._compiler = { _compiler: { _delegate: {} } };
    ngMocks.touch(node);

    expect(editor.exits).toBe(3);
    expect(editor.touches).toBe(0);
  });
});
