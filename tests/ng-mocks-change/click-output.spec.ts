import {
  AfterViewInit,
  Component,
  ElementRef,
  EventEmitter,
  OnDestroy,
  Output,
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
  selector: 'click-editor',
  template: '',
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: Editor, multi: true },
  ],
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class Editor
  implements AfterViewInit, ControlValueAccessor, OnDestroy
{
  @Output() public readonly ready = new EventEmitter<HTMLElement>();
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public value = '';

  private readonly host: HTMLElement;
  private readonly click = () => this.ready.emit(this.host);

  public constructor(element: ElementRef) {
    this.host = element.nativeElement;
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

  public ngAfterViewInit(): void {
    this.host.addEventListener('click', this.click);
  }

  public ngOnDestroy(): void {
    this.host.removeEventListener('click', this.click);
  }
}

/**
 * The editor emits an output during a native click event.
 * The parent's preview listens for input and blur but does not update the form control.
 */
describe('ng-mocks-change:click output', () => {
  it('keeps the parent preview separate from the editor callback', () => {
    TestBed.configureTestingModule({
      declarations: [Editor],
      imports: [ReactiveFormsModule],
    });
    const control = new FormControl('initial');
    let edits = 0;
    let blurs = 0;
    MockRender(
      '<click-editor [formControl]="control" (ready)="observe($event)"></click-editor>',
      {
        control,
        observe: (host: HTMLElement) => {
          host.addEventListener('input', () => {
            edits += 1;
          });
          host.addEventListener('blur', () => {
            blurs += 1;
          });
        },
      },
    );

    ngMocks.click('click-editor');
    ngMocks.change('click-editor', 'next');
    expect(control.value).toBe('next');
    expect(edits).toBe(0);
    ngMocks.touch('click-editor');
    expect(control.touched).toBe(true);
    expect(blurs).toBe(0);

    ngMocks.trigger('click-editor', 'input');
    expect(edits).toBe(1);
    ngMocks.trigger('click-editor', 'blur');
    expect(blurs).toBe(1);
  });
});
