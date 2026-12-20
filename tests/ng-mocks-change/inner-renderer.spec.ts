import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  Renderer2,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: EditorComponent,
      multi: true,
    },
  ],
  selector: 'custom-editor',
  ['standalone' as never]: false,
  template: '<input [value]="value" />',
})
class EditorComponent
  implements ControlValueAccessor, AfterViewInit, OnDestroy
{
  public value = '';
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  private removeInput: () => void = () => undefined;

  public constructor(
    private readonly host: ElementRef,
    private readonly renderer: Renderer2,
  ) {}

  public async ngAfterViewInit(): Promise<void> {
    await Promise.resolve();
    const input: HTMLInputElement =
      this.host.nativeElement.querySelector('input');
    this.removeInput = this.renderer.listen(input, 'input', () =>
      this.onChange(input.value.trim()),
    );
  }

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.value = value;
  }

  public ngOnDestroy(): void {
    this.removeInput();
  }
}

/**
 * A component accessor can listen on an inner input while its host uses a callback.
 * Changing the component must skip the inner listener.
 * Dispatching input on the child must still trim the value and notify the parent.
 */
describe('ng-mocks-change:inner renderer', () => {
  it('keeps the inner input listener separate from edits on the component', async () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    const events: number[] = [];
    const fixture = MockRender(
      '<custom-editor [formControl]="control" (input)="events.push(1)"></custom-editor>',
      { control, events },
    );
    await fixture.whenStable();
    ngMocks.change(EditorComponent, 'updated');
    expect(control.value).toBe('updated');
    expect(events).toEqual([]);

    const input =
      ngMocks.find<HTMLInputElement>('input').nativeElement;
    input.value = ' next ';
    ngMocks.trigger(input, 'input');
    expect(control.value).toBe('next');
    expect(events).toEqual([1]);
  });
});
