import {
  Component,
  ElementRef,
  HostListener,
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
  selector: 'target-ng-mocks-trigger-focus',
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
  public focusListener: any;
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

  @HostListener('focus', ['$event'])
  public hostListenerClick(event: any) {
    this.focusListener = event;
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

// fix for jest without jasmine assertions
const assertion: any =
  typeof jasmine === 'undefined' ? expect : jasmine;

describe('ng-mocks-trigger:focus', () => {
  beforeEach(() => MockBuilder(TargetComponent).keep(TargetModule));

  it('delivers an explicitly bubbling focus event to the host', () => {
    const component =
      MockRender(TargetComponent).point.componentInstance;
    ngMocks.trigger('input', 'focus', { bubbles: true });

    expect(component.focusTag.bubbles).toBe(true);
    expect(component.focusListener).toBe(component.focusTag);
  });

  it('is able to focus for all subscribers via ngMocks.trigger with string', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    if (fromEvent) {
      expect(component.focusFromEvent).toBeUndefined();
    }
    expect(component.focusTag).toBeUndefined();

    const debugElement = ngMocks.find('input');
    ngMocks.trigger(debugElement, 'focus', {
      x: 666,
      y: 777,
    });
    expect(component.focusTag).toEqual(
      assertion.objectContaining({
        x: 666,
        y: 777,
      }),
    );
    if (fromEvent) {
      expect(component.focusFromEvent).toBe(component.focusTag);
    }

    expect(component.focusListener).toBeUndefined();
    ngMocks.trigger(fixture.point, 'focus');
    expect(component.focusListener).toBeDefined();
  });

  it('updates the target when the same event is dispatched again', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    const input = ngMocks.find('input');
    const event = ngMocks.event('focus');

    ngMocks.trigger(input, event);
    expect(component.focusTag).toBe(event);
    expect(event.target).toBe(input.nativeElement);
    expect(component.focusListener).toBeUndefined();

    ngMocks.trigger(fixture.point, event);
    expect(component.focusListener).toBe(event);
    expect(event.target).toBe(fixture.point.nativeElement);
  });

  it('preserves an explicit target override during dispatch', () => {
    const fixture = MockRender(TargetComponent);
    const input = ngMocks.find('input');
    ngMocks.trigger(input, 'focus', {
      target: fixture.point.nativeElement,
    });

    expect(fixture.point.componentInstance.focusTag.target).toBe(
      fixture.point.nativeElement,
    );
  });

  it('is able to focus for all subscribers via ngMocks.trigger with event', () => {
    const fixture = MockRender(TargetComponent);
    const component = fixture.point.componentInstance;
    if (fromEvent) {
      expect(component.focusFromEvent).toBeUndefined();
    }
    expect(component.focusTag).toBeUndefined();

    const debugElement = ngMocks.find('input');
    const event = ngMocks.event(
      'focus',
      {
        bubbles: false,
      },
      {
        x: 666,
        y: 777,
      },
    );
    ngMocks.trigger(debugElement, event);
    expect(component.focusTag).toEqual(
      assertion.objectContaining({
        x: 666,
        y: 777,
      }),
    );
    if (fromEvent) {
      expect(component.focusFromEvent).toBe(component.focusTag);
    }

    expect(component.focusListener).toBeUndefined();
    ngMocks.trigger(fixture.point, event);
    expect(component.focusListener).toBeDefined();
  });
});
