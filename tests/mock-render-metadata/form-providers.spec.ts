import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_ASYNC_VALIDATORS,
  NG_VALIDATORS,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

import {
  isMockControlValueAccessor,
  isMockValidator,
  MockDirective,
  MockRender,
  MockRenderFactory,
} from 'ng-mocks';

@Directive({
  selector: '[ratingControl]',
  ['standalone' as never]: false,
  providers: [
    { provide: NG_VALUE_ACCESSOR, multi: true, useValue: {} },
    { provide: NG_VALIDATORS, multi: true, useValue: () => null },
  ],
})
class RatingControl {}

@Directive({
  selector: '[checkRating]',
  ['standalone' as never]: false,
  providers: [
    {
      provide: NG_ASYNC_VALIDATORS,
      multi: true,
      useValue: () => Promise.resolve(null),
    },
  ],
})
class CheckRating {}

/**
 * Rendering an attribute directive by type can create a generated selector.
 * The mock must still connect to its own form providers without an NgControl.
 */
describe('mock-render-metadata:form providers', () => {
  it('connects the rendered mock to the local accessor and validator', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(RatingControl)],
    });
    const point = MockRender(RatingControl, {}).point;
    const mock = point.componentInstance;
    const accessors = point.injector.get(
      NG_VALUE_ACCESSOR,
    ) as ControlValueAccessor & ControlValueAccessor[];
    const values: string[] = [];
    accessors[0].registerOnChange((value: string) =>
      values.push(value),
    );

    expect(isMockControlValueAccessor(mock)).toBe(true);
    if (isMockControlValueAccessor(mock)) {
      mock.__simulateChange('updated');
    }
    expect(values).toEqual(['updated']);
    expect(isMockValidator(mock)).toBe(true);
  });

  it('connects an async validator created through a render factory', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(CheckRating)],
    });
    const render = MockRenderFactory(CheckRating);
    const mock = render().point.componentInstance;
    expect(isMockValidator(mock)).toBe(true);
    expect(isMockControlValueAccessor(mock)).toBe(false);
  });
});
