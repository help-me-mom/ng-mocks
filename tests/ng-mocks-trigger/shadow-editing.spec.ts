import { TestBed } from '@angular/core/testing';
import {
  COMPOSITION_BUFFER_MODE,
  FormControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

/**
 * An editor inside a shadow root can lose composition or clipboard events.
 * Check IME buffering, propagation and cancellation across the boundary
 * and respect explicitly supplied event flags.
 */
describe('ng-mocks-trigger:shadow editing', () => {
  it('buffers input until composition ends on a custom editor', () => {
    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      providers: [
        { provide: COMPOSITION_BUFFER_MODE, useValue: true },
      ],
    });
    const control = new FormControl('initial');
    MockRender(
      '<div ngDefaultControl [formControl]="control"></div>',
      { control },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(input);

    // The accessor reads the editor's value when Angular handles a retargeted event.
    ngMocks.trigger(input, 'compositionstart');
    host.value = 'draft';
    ngMocks.trigger(input, 'input');
    expect(control.value).toBe('initial');

    host.value = 'final';
    ngMocks.trigger(input, 'compositionend');
    expect(control.value).toBe('final');
  });

  it('allows cancellation before editing but not during composition updates', () => {
    const events: Event[] = [];
    MockRender(
      '<div (beforeinput)="record($event)" (compositionstart)="record($event)" (compositionupdate)="record($event)" (compositionend)="record($event)"></div>',
      { record: (event: Event) => events.push(event) },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const editor = document.createElement('textarea');
    host.attachShadow({ mode: 'open' }).append(editor);
    ngMocks.trigger(editor, 'beforeinput');
    ngMocks.trigger(editor, 'compositionstart');
    ngMocks.trigger(editor, 'compositionupdate');
    ngMocks.trigger(editor, 'compositionend');
    ngMocks.trigger(editor, 'compositionend', { composed: false });
    expect(events.length).toBe(4);
    expect(events[0].cancelable).toBe(true);
    expect(events[1].cancelable).toBe(true);
    expect(events[2].cancelable).toBe(false);
    expect(events[3].cancelable).toBe(false);
  });

  it('honors editable hosts and explicit dispatch flags', () => {
    const host = document.createElement('div');
    const editor = document.createElement('div');
    host.attachShadow({ mode: 'open' }).append(editor);
    const events: Event[] = [];
    host.addEventListener('compositionend', event =>
      events.push(event),
    );
    ngMocks.trigger(editor, 'compositionend');
    expect(events.length).toBe(0);
    editor.setAttribute('contenteditable', 'true');
    ngMocks.trigger(editor, 'compositionend');
    ngMocks.trigger(editor, 'compositionend', { cancelable: true });
    expect(events.length).toBe(2);
    expect(events[0].cancelable).toBe(false);
    expect(events[1].cancelable).toBe(true);
  });

  it('delivers clipboard events to the outer editor', () => {
    const events: string[] = [];
    MockRender(
      '<div (copy)="record($event)" (cut)="record($event)" (paste)="record($event)"></div>',
      { record: (event: Event) => events.push(event.type) },
    );
    const host = ngMocks.find<HTMLDivElement>('div').nativeElement;
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(input);
    ngMocks.trigger(input, 'copy');
    ngMocks.trigger(input, 'cut');
    ngMocks.trigger(input, 'paste');
    ngMocks.trigger(input, 'paste', { composed: false });
    expect(events).toEqual(['copy', 'cut', 'paste']);
  });
});
