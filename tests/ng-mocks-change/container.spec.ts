import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EditorDirective,
      multi: true,
    },
  ],
  selector: '[editor]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class EditorDirective implements ControlValueAccessor {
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

describe('ng-mocks-change:container', () => {
  it('uses the named callbacks without a native element', () => {
    TestBed.configureTestingModule({
      declarations: [EditorDirective],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<ng-container #group editor [formControl]="control"></ng-container>',
      { control },
    );
    const group = ngMocks.reveal(fixture, '#group');
    const editor = ngMocks.get(group, EditorDirective);

    ngMocks.change(group, 'next', 'customChange');
    expect(editor.writes).toEqual(['initial', 'next']);
    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(false);

    ngMocks.touch(group, 'customTouch');
    expect(control.touched).toBe(true);
  });

  it('uses a mocked accessor without a native element', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(EditorDirective)],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const fixture = MockRender(
      '<ng-container #group editor [formControl]="control"></ng-container>',
      { control },
    );
    const group = ngMocks.reveal(fixture, '#group');

    ngMocks.change(group, 'next');
    expect(control.value).toBe('next');
    expect(control.dirty).toBe(true);
    expect(control.touched).toBe(false);

    ngMocks.touch(group);
    expect(control.touched).toBe(true);
  });
});
