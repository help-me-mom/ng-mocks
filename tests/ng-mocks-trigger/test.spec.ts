import {
  Component,
  ElementRef,
  NgModule,
  OnDestroy,
  ViewChild,
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import * as rxjs from 'rxjs';
import { tap } from 'rxjs/operators';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

// TODO remove with A5
let fromEvent: any;
try {
  fromEvent = (rxjs as any).fromEvent;
} catch {
  // nothing to do
}

@Component({
  selector: 'target-ng-mocks-trigger',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <input
      [formControl]="control"
      (focus)="focusTag = $event"
      #element
    />
  `,
})
class TargetComponent implements OnDestroy {
  public readonly control = new FormControl();
  public focusFromEvent: any;
  public focusTag: any;

  private subscription?: rxjs.Subscription;

  @ViewChild('element', {} as never)
  public set element(value: ElementRef) {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
    this.subscription = fromEvent
      ? fromEvent(value.nativeElement, 'focus')
          .pipe(
            tap(event => {
              this.focusFromEvent = event;
            }),
          )
          .subscribe()
      : undefined;
  }

  public ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }
}

@NgModule({
  declarations: [TargetComponent],
  imports: [ReactiveFormsModule],
})
class TargetModule {}

describe('ng-mocks-trigger:test', () => {
  beforeEach(() => MockBuilder(TargetComponent).keep(TargetModule));

  it('bubbles focusin and focusout without allowing a parent to cancel them', () => {
    const events: Event[] = [];
    MockRender(
      `<div (focusin)="record($event)" (focusout)="record($event)">
        <input />
      </div>`,
      { record: (event: Event) => events.push(event) },
    );

    ngMocks.trigger('input', 'focusin');
    ngMocks.trigger('input', 'focusout');

    expect(events.length).toBe(2);
    expect(events[0].cancelable).toBe(false);
    expect(events[1].cancelable).toBe(false);
  });

  it('keeps explicit cancellation options on native edits', () => {
    const events: Event[] = [];
    MockRender(
      `<div (input)="record($event)" (change)="record($event)">
        <textarea></textarea><select></select>
      </div>`,
      { record: (event: Event) => events.push(event) },
    );

    ngMocks.trigger('textarea', 'input');
    ngMocks.trigger('select', 'change');
    ngMocks.trigger('textarea', 'input', { cancelable: true });

    expect(events.length).toBe(3);
    expect(events[0].cancelable).toBe(false);
    expect(events[1].cancelable).toBe(false);
    events[2].preventDefault();
    expect(events[2].defaultPrevented).toBe(true);
  });

  it('distinguishes native edits of editable content from custom input events', () => {
    const events: Event[] = [];
    MockRender(
      `<section (input)="record($event)">
        <div contenteditable="true"></div>
        <span contenteditable="false"></span>
        <p></p>
      </section>`,
      { record: (event: Event) => events.push(event) },
    );

    ngMocks.trigger('div', 'input');
    ngMocks.trigger('span', 'input');
    ngMocks.trigger('p', 'input');

    expect(events.length).toBe(3);
    expect(events[0].cancelable).toBe(false);
    expect(events[1].cancelable).toBe(true);
    expect(events[2].cancelable).toBe(true);
  });

  it('preserves cancellation for a custom change event', () => {
    const events: Event[] = [];
    MockRender('<div (change)="record($event)"></div>', {
      record: (event: Event) => events.push(event),
    });

    ngMocks.trigger('div', 'change');
    events[0].preventDefault();
    expect(events[0].defaultPrevented).toBe(true);
  });

  it('keeps mouse entry and exit on the target by default', () => {
    const events: string[] = [];
    MockRender(
      `
      <div (mouseenter)="record('enter')" (mouseleave)="record('leave')">
        <span></span>
      </div>
    `,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('span', 'mouseenter');
    ngMocks.trigger('span', 'mouseleave');
    expect(events).toEqual([]);

    ngMocks.trigger('span', 'mouseleave', { bubbles: true });
    expect(events).toEqual(['leave']);
  });

  it('keeps pointer entry and exit on the target by default', () => {
    const events: string[] = [];
    MockRender(
      `
      <div (pointerenter)="record('enter')" (pointerleave)="record('leave')">
        <span></span>
      </div>
    `,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('span', 'pointerenter');
    ngMocks.trigger('span', 'pointerleave');
    expect(events).toEqual([]);

    ngMocks.trigger('span', 'pointerenter', { bubbles: true });
    expect(events).toEqual(['enter']);
  });

  it('keeps a toggle on the disclosure unless bubbling is requested', () => {
    const events: string[] = [];
    MockRender(
      `<div (toggle)="record('parent')">
        <details (toggle)="record('details')"><summary>More</summary></details>
      </div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('details', 'toggle');
    expect(events).toEqual(['details']);

    ngMocks.trigger('details', 'toggle', { bubbles: true });
    expect(events).toEqual(['details', 'details', 'parent']);
  });

  it('keeps playback events on the video unless bubbling is requested', () => {
    const events: string[] = [];
    MockRender(
      `<div (play)="record('parent play')" (ended)="record('parent ended')">
        <video (play)="record('play')" (ended)="record('ended')"></video>
      </div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('video', 'play');
    ngMocks.trigger('video', 'ended');
    expect(events).toEqual(['play', 'ended']);

    ngMocks.trigger('video', 'ended', { bubbles: true });
    expect(events).toEqual([
      'play',
      'ended',
      'ended',
      'parent ended',
    ]);
  });

  it('keeps pause and playing on the audio element', () => {
    const events: string[] = [];
    MockRender(
      `<div (pause)="record('parent pause')" (playing)="record('parent playing')">
        <audio (pause)="record('pause')" (playing)="record('playing')"></audio>
      </div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('audio', 'playing');
    ngMocks.trigger('audio', 'pause');
    expect(events).toEqual(['playing', 'pause']);
  });

  it('keeps loading and seeking events on the video element', () => {
    const events: string[] = [];
    MockRender(
      `<div (loadedmetadata)="record('parent metadata')" (seeked)="record('parent seek')">
        <video (loadedmetadata)="record('metadata')" (seeked)="record('seek')"></video>
      </div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('video', 'loadedmetadata');
    ngMocks.trigger('video', 'seeked');

    expect(events).toEqual(['metadata', 'seek']);
  });

  it('bubbles audio updates only when requested', () => {
    const events: string[] = [];
    MockRender(
      `<div (timeupdate)="record('parent time')" (volumechange)="record('parent volume')">
        <audio (timeupdate)="record('time')" (volumechange)="record('volume')"></audio>
      </div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('audio', 'timeupdate');
    ngMocks.trigger('audio', 'volumechange');
    expect(events).toEqual(['time', 'volume']);

    ngMocks.trigger('audio', 'timeupdate', { bubbles: true });
    expect(events).toEqual(['time', 'volume', 'time', 'parent time']);
  });

  it('respects explicit cancellation options on a media event', () => {
    const events: Event[] = [];
    MockRender('<video (progress)="record($event)"></video>', {
      record: (event: Event) => {
        event.preventDefault();
        events.push(event);
      },
    });

    ngMocks.trigger('video', 'progress');
    expect(events[0].bubbles).toBe(false);
    expect(events[0].defaultPrevented).toBe(false);

    ngMocks.trigger('video', 'progress', { cancelable: true });
    expect(events[1].defaultPrevented).toBe(true);
  });

  it('keeps a custom progress event bubbling outside media elements', () => {
    const events: string[] = [];
    MockRender(
      '<div (progress)="record($event.type)"><span></span></div>',
      {
        record: (name: string) => events.push(name),
      },
    );

    ngMocks.trigger('span', 'progress');

    expect(events).toEqual(['progress']);
  });

  it('keeps a close event on the dialog unless bubbling is requested', () => {
    const events: string[] = [];
    MockRender(
      `<div (close)="record('parent')">
        <dialog (close)="record('dialog')"></dialog>
      </div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('dialog', 'close');
    expect(events).toEqual(['dialog']);

    ngMocks.trigger('dialog', 'close', { bubbles: true });
    expect(events).toEqual(['dialog', 'dialog', 'parent']);
  });

  it('keeps cancel on the dialog unless bubbling is requested', () => {
    const events: string[] = [];
    MockRender(
      `<div (cancel)="record('parent')">
        <dialog (cancel)="record('dialog')"></dialog>
      </div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('dialog', 'cancel');
    expect(events).toEqual(['dialog']);

    ngMocks.trigger('dialog', 'cancel', { bubbles: true });
    expect(events).toEqual(['dialog', 'dialog', 'parent']);
  });

  it('lets a file picker cancellation reach the parent', () => {
    const targets: Array<EventTarget | null> = [];
    MockRender(
      '<div (cancel)="record($event)"><input type="file" /></div>',
      { record: (event: Event) => targets.push(event.target) },
    );
    const input = ngMocks.find('input');

    ngMocks.trigger(input, 'cancel');

    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(input.nativeElement);
  });

  it('keeps custom event names bubbling on unrelated elements', () => {
    const events: string[] = [];
    MockRender(
      `<div (close)="record('close')" (play)="record('play')"><span></span></div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('span', 'close');
    ngMocks.trigger('span', 'play');
    expect(events).toEqual(['close', 'play']);
  });

  it('preserves a bubbling custom close event on a menu item', () => {
    const events: Event[] = [];
    MockRender(
      '<div (close)="record($event)"><span>Close menu</span></div>',
      { record: (event: Event) => events.push(event) },
    );
    const event = new CustomEvent('close', { bubbles: true });

    ngMocks.trigger('span', event);
    expect(events.length).toBe(1);
    expect(events[0]).toBe(event);
  });

  it('uses the detail of a native override without dispatching the override', () => {
    const events: CustomEvent[] = [];
    MockRender('<div (update)="record($event)"></div>', {
      record: (event: CustomEvent) => events.push(event),
    });
    const detail = { id: 1 };
    const override = new CustomEvent('other', { detail });
    const event = ngMocks.event(
      'update',
      { detail: 'initial' },
      override,
    );

    ngMocks.trigger('div', event);

    expect(events.length).toBe(1);
    expect(event).toBe(events[0]);
    expect(events[0].detail).toBe(detail);
    expect(override.target).toBeNull();
  });

  it('keeps an invalid event on the control unless bubbling is requested', () => {
    const events: string[] = [];
    MockRender(
      `<form ngNoForm (invalid)="record('form')">
        <input required (invalid)="record('input')" />
      </form>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('input', 'invalid');
    expect(events).toEqual(['input']);

    ngMocks.trigger('input', 'invalid', { bubbles: true });
    expect(events).toEqual(['input', 'input', 'form']);
  });

  it('keeps a resource error on the image unless bubbling is requested', () => {
    const events: string[] = [];
    MockRender(
      `<div (error)="record('parent'); $event.stopPropagation()">
        <img alt="Example" (error)="record('image')" />
      </div>`,
      { record: (name: string) => events.push(name) },
    );

    ngMocks.trigger('img', 'error');
    expect(events).toEqual(['image']);

    ngMocks.trigger('img', 'error', { bubbles: true });
    expect(events).toEqual(['image', 'image', 'parent']);
  });

  it('delivers a reset event to the parent of the form', () => {
    const targets: Array<EventTarget | null> = [];
    const fixture = MockRender(
      '<div (reset)="record($event)"><form></form></div>',
      { record: (event: Event) => targets.push(event.target) },
    );
    const form = ngMocks.find(fixture, 'form');
    ngMocks.trigger(form, 'reset');

    expect(targets.length).toBe(1);
    expect(targets[0]).toBe(form.nativeElement);
  });

  it('throws on empty elements', () => {
    MockRender(TargetComponent);

    const debugElement = ngMocks.find('div', undefined);
    try {
      ngMocks.trigger(debugElement, 'focus');
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        'Cannot trigger focus event undefined element',
      );
    }

    try {
      ngMocks.trigger(debugElement, ngMocks.event('click'));
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        'Cannot trigger click event undefined element',
      );
    }
  });

  it('skips on disabled elements', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const debugElement = ngMocks.find('input');

    component.control.disable();
    fixture.detectChanges();
    ngMocks.trigger(debugElement, 'focus');
    if (fromEvent) {
      expect(component.focusFromEvent).toBeUndefined();
    }
    expect(component.focusTag).toBeUndefined();

    component.control.enable();
    fixture.detectChanges();
    ngMocks.trigger(debugElement, 'focus');
    if (fromEvent) {
      expect(component.focusFromEvent).toBeDefined();
    }
    expect(component.focusTag).toBeDefined();
  });
});
