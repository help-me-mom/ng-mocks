import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  NgControl,
  ReactiveFormsModule,
} from '@angular/forms';

import { MockRender, ngMocks } from 'ng-mocks';

class SharedAccessor implements ControlValueAccessor {
  public onChange: (value: string) => void = () => undefined;
  public onTouched: () => void = () => undefined;
  public readonly writes: string[] = [];

  public registerOnChange(callback: (value: string) => void): void {
    this.onChange = callback;
  }

  public registerOnTouched(callback: () => void): void {
    this.onTouched = callback;
  }

  public writeValue(value: string): void {
    this.writes.push(value);
  }
}

/**
 * A shared useValue accessor can outlive the injector that first configured it.
 * Reconnect it after module teardown and after TestBed reuses the configured module.
 * Check the write sequence and keep the first control unchanged on the second edit.
 */
describe('ng-mocks-change:shared accessor', () => {
  it('uses the active injector when a shared accessor reconnects after teardown', () => {
    const shared = new SharedAccessor();
    @Directive({
      selector: 'input[shared]',
      ['standalone' as never]: false,
      providers: [
        { provide: NG_VALUE_ACCESSOR, useValue: shared, multi: true },
      ],
    })
    class SharedDirective {}

    const setup = {
      imports: [ReactiveFormsModule],
      declarations: [SharedDirective],
      teardown: { destroyAfterEach: true },
    };
    const template = '<input shared [formControl]="control" />';
    const first = new FormControl('first');
    TestBed.configureTestingModule(setup);
    MockRender(template, { control: first });
    expect(ngMocks.get('input', NgControl).valueAccessor).toBe(
      shared,
    );
    ngMocks.change('input', 'one');
    expect(first.value).toBe('one');
    TestBed.resetTestingModule();

    const second = new FormControl('second');
    TestBed.configureTestingModule(setup);
    MockRender(template, { control: second });
    expect(ngMocks.get('input', NgControl).valueAccessor).toBe(
      shared,
    );
    ngMocks.change('input', 'two');
    expect(second.value).toBe('two');
    expect(first.value).toBe('one');
    expect(shared.writes).toEqual(['first', 'one', 'second', 'two']);
  });

  it('reconnects a shared accessor when TestBed reuses the configured module', () => {
    const shared = new SharedAccessor();
    @Directive({
      selector: 'input[shared]',
      ['standalone' as never]: false,
      providers: [
        { provide: NG_VALUE_ACCESSOR, useValue: shared, multi: true },
      ],
    })
    class ReusedDirective {}

    TestBed.configureTestingModule({
      imports: [ReactiveFormsModule],
      declarations: [ReusedDirective],
      teardown: { destroyAfterEach: true },
    });
    const template = '<input shared [formControl]="control" />';
    const first = new FormControl('first');
    MockRender(template, { control: first });
    ngMocks.change('input', 'one');
    ngMocks.flushTestBed();

    const second = new FormControl('second');
    MockRender(template, { control: second });
    expect(ngMocks.get('input', NgControl).valueAccessor).toBe(
      shared,
    );
    ngMocks.change('input', 'two');
    expect(second.value).toBe('two');
    expect(first.value).toBe('one');
    expect(shared.writes).toEqual(['first', 'one', 'second', 'two']);
  });
});
