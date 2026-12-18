import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: CvaComponent,
      multi: true,
    },
  ],
  selector: 'custom-callback-control',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class CvaComponent implements ControlValueAccessor {
  public readonly writes: string[] = [];
  public customChange: (value: string) => void = () => undefined;
  public customTouch: () => void = () => undefined;

  public registerOnChange(callback: (value: string) => void): void {
    this.customChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.customTouch = callback;
  }

  public writeValue(value: string): void {
    this.writes.push(value);
  }
}

describe('ng-mocks-change:explicit callbacks', () => {
  // The host observes DOM events. Those listeners do not call the accessor.
  const template = `<custom-callback-control [formControl]="control"
    (input)="events.push('input')" (blur)="events.push('blur')">
  </custom-callback-control>`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [CvaComponent],
      imports: [ReactiveFormsModule],
    });
  });

  it('uses a live blur property on a custom control', () => {
    const control = new FormControl('initial');
    MockRender(
      '<custom-callback-control [formControl]="control"></custom-callback-control>',
      { control },
    );
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);
    Reflect.set(element.nativeElement, 'onblur', () =>
      accessor.customTouch(),
    );

    ngMocks.touch(element);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
  });

  it('uses a live input property on a custom control', () => {
    const control = new FormControl('initial');
    MockRender(
      '<custom-callback-control [formControl]="control"></custom-callback-control>',
      { control },
    );
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);
    Reflect.set(element.nativeElement, 'oninput', () =>
      accessor.customChange(element.nativeElement.value.trim()),
    );

    ngMocks.change(element, ' next ');
    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
  });

  it('uses the named change callback even with an input listener', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template, { control, events });
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);
    expect(ngMocks.get(element, NgControl).valueAccessor).toBe(
      accessor,
    );
    expect(accessor.writes).toEqual(['initial']);

    ngMocks.change(element, 'updated', 'customChange');

    expect(control.value).toBe('updated');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(false);
    expect(accessor.writes).toEqual(['initial', 'updated']);
    expect(events).toEqual([]);
    control.setValue('parent');
    expect(accessor.writes).toEqual(['initial', 'updated', 'parent']);
  });

  it('uses the named touch callback even with a blur listener', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template, { control, events });
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);
    expect(control.touched).toBe(false);

    ngMocks.touch(element, 'customTouch');

    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(control.value).toBe('initial');
    expect(accessor.writes).toEqual(['initial']);
    expect(events).toEqual([]);
  });

  it('reads a named change callback once and calls it on the accessor', () => {
    const control = new FormControl('initial');
    MockRender(template, { control, events: [] });
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);
    let reads = 0;
    Object.defineProperty(accessor, 'changeValue', {
      get: () => {
        reads += 1;
        return function (this: CvaComponent, value: string) {
          this.customChange(value);
        };
      },
    });

    ngMocks.change(element, 'updated', 'changeValue');

    expect(reads).toBe(1);
    expect(control.value).toBe('updated');
    expect(accessor.writes).toEqual(['initial', 'updated']);
    expect(control.untouched).toBe(true);
  });

  it('reads the selected touch callback once and calls it on the accessor', () => {
    const control = new FormControl('initial');
    MockRender(
      '<custom-callback-control [formControl]="control"></custom-callback-control>',
      { control },
    );
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);
    let reads = 0;
    Object.defineProperty(accessor, 'onTouched', {
      get: () => {
        reads += 1;
        return function (this: CvaComponent) {
          this.customTouch();
        };
      },
    });

    ngMocks.touch(element);

    expect(reads).toBe(1);
    expect(control.touched).toBe(true);
    expect(control.pristine).toBe(true);
    expect(accessor.writes).toEqual(['initial']);
  });

  it('rejects unknown callback names without dispatching events', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template, { control, events });
    const element = ngMocks.find(CvaComponent);

    try {
      ngMocks.change(element, 'ignored', 'missingChange');
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        "please ensure it has 'missingChange' method",
      );
    }
    try {
      ngMocks.touch(element, 'missingTouch');
      fail('an error expected');
    } catch (error) {
      expect((error as Error).message).toContain(
        "please ensure it has 'missingTouch' method",
      );
    }
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);
    expect(ngMocks.get(element, CvaComponent).writes).toEqual([
      'initial',
    ]);
    expect(events).toEqual([]);
  });

  it('rejects the accessor constructor before writing to the control', () => {
    const control = new FormControl('initial');
    MockRender(template, { control, events: [] });
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);

    expect(() =>
      ngMocks.change(element, 'ignored', 'constructor'),
    ).toThrow();
    expect(accessor.writes).toEqual(['initial']);
    expect(control.value).toBe('initial');
    expect(control.pristine).toBe(true);
  });

  it('rejects an inherited Object method as a touch callback', () => {
    const control = new FormControl('initial');
    MockRender(template, { control, events: [] });
    const element = ngMocks.find(CvaComponent);

    expect(() => ngMocks.touch(element, 'toString')).toThrow();
    expect(control.untouched).toBe(true);
  });

  it('uses an application callback that shadows an Object method', () => {
    const control = new FormControl('initial');
    MockRender(template, { control, events: [] });
    const element = ngMocks.find(CvaComponent);
    const accessor = ngMocks.get(element, CvaComponent);
    Object.defineProperty(accessor, 'valueOf', {
      value: accessor.customChange,
    });

    ngMocks.change(element, 'updated', 'valueOf');

    expect(control.value).toBe('updated');
    expect(accessor.writes).toEqual(['initial', 'updated']);
    expect(control.dirty).toBe(true);
  });

  it('dispatches the usual events when no callback name is supplied', () => {
    const control = new FormControl('initial');
    const events: string[] = [];
    MockRender(template, { control, events });
    const element = ngMocks.find(CvaComponent);

    ngMocks.change(element, 'updated');
    ngMocks.touch(element);

    expect(events).toEqual(['input', 'blur', 'blur']);
    expect(control.value).toBe('initial');
    expect(control.untouched).toBe(true);
  });
});
