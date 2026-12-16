import { CommonModule } from '@angular/common';
import {
  Component,
  ElementRef,
  HostListener,
  NgModule,
  OnDestroy,
  ViewChild,
} from '@angular/core';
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
  selector: 'target-ng-mocks-trigger-click',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: ' <div (click)="clickTag = $event" #element></div> ',
})
class TargetComponent implements OnDestroy {
  public clickFromEvent: any;
  public clickListener: any;
  public clickTag: any;

  private subscription?: rxjs.Subscription;

  @ViewChild('element', {} as never)
  public set element(value: ElementRef) {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
    this.subscription = fromEvent
      ? fromEvent(value.nativeElement, 'click')
          .pipe(
            tap(event => {
              this.clickFromEvent = event;
            }),
          )
          .subscribe()
      : undefined;
  }

  @HostListener('click', ['$event'])
  public hostListenerClick(event: any) {
    this.clickListener = event;
  }

  public ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe();
    }
  }
}

@NgModule({
  declarations: [TargetComponent],
  imports: [CommonModule],
})
class TargetModule {}

// fix for jest without jasmine assertions
const assertion: any =
  typeof jasmine === 'undefined' ? expect : jasmine;

describe('ng-mocks-trigger:click', () => {
  beforeEach(() => MockBuilder(TargetComponent).keep(TargetModule));

  it('respects a custom element with a string disabled state', () => {
    const button = Object.assign(
      document.createElement('custom-button'),
      {
        disabled: 'disabled',
      },
    );
    let clicks = 0;
    button.addEventListener('click', () => {
      clicks += 1;
    });

    ngMocks.click(button);
    expect(clicks).toBe(0);

    button.disabled = '';
    ngMocks.click(button);
    expect(clicks).toBe(1);
  });

  it('skips an option while its group is disabled', () => {
    const clicks: string[] = [];
    MockRender(
      `<select>
        <optgroup disabled label="Group">
          <option (click)="record('option')">Option</option>
        </optgroup>
        <option id="other" (click)="record('other')">Other</option>
      </select>`,
      { record: (name: string) => clicks.push(name) },
    );

    ngMocks.click('optgroup option');
    ngMocks.click('#other');
    expect(clicks).toEqual(['other']);

    ngMocks.find<HTMLOptGroupElement>(
      'optgroup',
    ).nativeElement.disabled = false;
    ngMocks.click('optgroup option');
    expect(clicks).toEqual(['other', 'option']);
  });

  it('respects the disabled state of a detached option', () => {
    const option = document.createElement('option');
    let clicks = 0;
    option.addEventListener('click', () => {
      clicks += 1;
    });

    option.disabled = true;
    ngMocks.click(option);
    expect(clicks).toBe(0);

    option.disabled = false;
    ngMocks.click(option);
    expect(clicks).toBe(1);
  });

  it('allows clicks in the first legend of a disabled fieldset', () => {
    const clicks: string[] = [];
    MockRender(
      `
      <fieldset disabled>
        <span (click)="record('span')"></span>
        <legend><button (click)="record('legend')"></button></legend>
        <legend><button id="second" (click)="record('second')"></button></legend>
        <button id="outside" (click)="record('outside')"></button>
      </fieldset>
    `,
      { record: (name: string) => clicks.push(name) },
    );

    ngMocks.click('legend button');
    ngMocks.click('#second');
    ngMocks.click('#outside');
    ngMocks.click('span');

    expect(clicks).toEqual(['legend', 'span']);

    ngMocks.find<HTMLFieldSetElement>(
      'fieldset',
    ).nativeElement.disabled = false;
    ngMocks.click('#outside');
    expect(clicks).toEqual(['legend', 'span', 'outside']);
  });

  it('respects inherited event settings and keeps the custom detail', () => {
    class Settings {
      public readonly detail = 'payload';

      public get bubbles(): boolean {
        return false;
      }
    }

    const component =
      MockRender(TargetComponent).point.componentInstance;
    const event = ngMocks.event('click', new Settings());
    ngMocks.trigger('div', event);

    expect(component.clickListener).toBeUndefined();
    expect(component.clickTag).toBe(event);
    expect(component.clickTag.detail).toBe('payload');
  });

  it('reads the bubbling option once before native dispatch', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    let reads = 0;
    ngMocks.click('div', {
      get bubbles() {
        reads += 1;
        return false;
      },
    });

    expect(component.clickListener).toBeUndefined();
    expect(reads).toBe(1);
    expect(component.clickTag.bubbles).toBe(false);
    expect(reads).toBe(1);
  });

  it('keeps a non-bubbling click on the child and leaves payload getters lazy', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    let reads = 0;
    ngMocks.click('div', {
      bubbles: false,
      get x() {
        reads += 1;
        return 12;
      },
    });

    expect(component.clickTag.bubbles).toBe(false);
    expect(component.clickListener).toBeUndefined();
    expect(reads).toBe(0);
    expect(component.clickTag.x).toBe(12);
    expect(reads).toBe(1);
  });

  it('dispatches the coordinates supplied to ngMocks.event', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const event = ngMocks.event('click', { x: 1, y: 2 });
    ngMocks.trigger('div', event);

    expect(component.clickTag).toBe(event);
    expect(component.clickListener).toBe(event);
    expect(component.clickTag.x).toBe(1);
    expect(component.clickTag.y).toBe(2);
  });

  it('keeps event payload getters lazy and gives explicit overrides priority', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    let reads = 0;
    const event = ngMocks.event(
      'click',
      {
        bubbles: true,
        x: 1,
        get y() {
          reads += 1;
          return 2;
        },
      },
      { bubbles: false, x: 3 },
    );
    ngMocks.trigger('div', event);

    expect(component.clickListener).toBeUndefined();
    expect(component.clickTag.x).toBe(3);
    expect(reads).toBe(0);
    expect(component.clickTag.y).toBe(2);
    expect(reads).toBe(1);
  });

  it('uses native event settings without copying the original event identity', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const div = ngMocks.find('div');
    const init = new MouseEvent('other', {
      bubbles: true,
      clientX: 9,
    });
    const event = ngMocks.event('click', init);
    ngMocks.trigger(div, event);

    expect(component.clickListener).toBe(event);
    expect(component.clickTag.type).toBe('click');
    expect(component.clickTag.target).toBe(div.nativeElement);
    expect(component.clickTag.clientX).toBeUndefined();
    expect(init.target).toBeNull();
  });

  it('uses event settings from another window without copying its mouse getters', () => {
    const events: CustomEvent[] = [];
    MockRender(
      '<div (click)="record($event)"><iframe></iframe></div>',
      { record: (event: CustomEvent) => events.push(event) },
    );
    const frame =
      ngMocks.find<HTMLIFrameElement>('iframe').nativeElement;
    const init = frame.contentDocument!.createEvent('MouseEvents');
    init.initUIEvent('other', true, false, frame.contentWindow!, 2);

    // The iframe has a separate Event constructor.
    const event = ngMocks.event('click', init);
    ngMocks.trigger(frame, event);

    expect(events.length).toBe(1);
    expect(event).toBe(events[0]);
    expect(events[0].detail).toBe(2);
    expect(event.type).toBe('click');
    expect(event.target).toBe(frame);
    expect(event.cancelable).toBe(false);
    expect('clientX' in event).toBe(false);
    expect(init.target).toBeNull();
  });

  it('uses the native payload flags without replacing the click event', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    const div = ngMocks.find('div');
    const payload = new MouseEvent('other', {
      bubbles: false,
      clientX: 9,
      detail: 2,
    });

    ngMocks.click(div, payload);

    expect(component.clickListener).toBeUndefined();
    expect(component.clickTag.type).toBe('click');
    expect(component.clickTag.target).toBe(div.nativeElement);
    expect(component.clickTag.detail).toBe(2);
    expect('clientX' in component.clickTag).toBe(false);
    expect(payload.target).toBeNull();
  });

  it('applies the cancelable override to native cancellation', () => {
    const event = ngMocks.event(
      'click',
      { cancelable: true },
      { cancelable: false },
    );

    // A shadow property alone leaves the native event cancelable.
    event.preventDefault();
    expect(event.cancelable).toBe(false);
    expect(event.defaultPrevented).toBe(false);
  });

  it('is able to click for all subscribers via ngMocks.click', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    if (fromEvent) {
      expect(component.clickFromEvent).toBeUndefined();
    }
    expect(component.clickListener).toBeUndefined();
    expect(component.clickTag).toBeUndefined();

    const div = ngMocks.find('div');
    ngMocks.click(div, {
      x: 666,
      y: 777,
    });

    expect(component.clickListener).toEqual(
      assertion.objectContaining({
        x: 666,
        y: 777,
      }),
    );
    if (fromEvent) {
      expect(component.clickFromEvent).toBe(component.clickListener);
    }
    expect(component.clickTag).toBe(component.clickListener);
  });

  it('is able to click for all subscribers via ngMocks.touch with string', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    if (fromEvent) {
      expect(component.clickFromEvent).toBeUndefined();
    }
    expect(component.clickListener).toBeUndefined();
    expect(component.clickTag).toBeUndefined();

    const div = ngMocks.find('div');
    ngMocks.trigger(div, 'click', {
      x: 666,
      y: 777,
    });

    expect(component.clickListener).toEqual(
      assertion.objectContaining({
        x: 666,
        y: 777,
      }),
    );
    if (fromEvent) {
      expect(component.clickFromEvent).toBe(component.clickListener);
    }
    expect(component.clickTag).toBe(component.clickListener);
  });

  it('is able to click for all subscribers via ngMocks.touch with event', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    if (fromEvent) {
      expect(component.clickFromEvent).toBeUndefined();
    }
    expect(component.clickListener).toBeUndefined();
    expect(component.clickTag).toBeUndefined();

    const div = ngMocks.find('div');
    const event = ngMocks.event(
      'click',
      {
        bubbles: true,
      },
      {
        x: 666,
        y: 777,
      },
    );
    ngMocks.trigger(div, event);

    expect(component.clickListener).toEqual(
      assertion.objectContaining({
        x: 666,
        y: 777,
      }),
    );
    if (fromEvent) {
      expect(component.clickFromEvent).toBe(component.clickListener);
    }
    expect(component.clickTag).toBe(component.clickListener);
  });
});
