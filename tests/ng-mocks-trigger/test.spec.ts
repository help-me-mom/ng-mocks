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
