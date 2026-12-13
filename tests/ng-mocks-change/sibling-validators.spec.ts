import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NG_ASYNC_VALIDATORS } from '@angular/forms';

import {
  isMockValidator,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

let calls = 0;

@Directive({
  selector: '[localValidator]',
  standalone: true,
  providers: [
    {
      provide: NG_ASYNC_VALIDATORS,
      multi: true,
      useValue: () => Promise.resolve(null),
    },
  ],
})
class Local {}

@Directive({
  selector: '[siblingValidator]',
  standalone: true,
  providers: [
    {
      provide: NG_ASYNC_VALIDATORS,
      multi: true,
      useFactory: () => {
        calls++;
        return () => Promise.resolve(null);
      },
    },
  ],
})
class Sibling {}

describe('ng-mocks-change:sibling-validators', () => {
  beforeEach(() => {
    calls = 0;
  });

  it('leaves the sibling lazy with a real directive', () => {
    TestBed.configureTestingModule({ imports: [Local, Sibling] });
    const fixture = MockRender(
      '<div localValidator siblingValidator></div>',
    );
    const node = ngMocks.find(fixture, 'div');
    expect(calls).toBe(0);
    expect(node.injector.get(NG_ASYNC_VALIDATORS).length).toBe(2);
    expect(calls).toBe(1);
  });

  it('leaves the sibling lazy with a mocked directive', () => {
    TestBed.configureTestingModule({
      imports: [MockDirective(Local), Sibling],
    });
    const fixture = MockRender(
      '<div localValidator siblingValidator></div>',
    );
    const node = ngMocks.find(fixture, 'div');
    expect(isMockValidator(ngMocks.get(node, Local))).toBe(true);
    expect(calls).toBe(0);
    expect(node.injector.get(NG_ASYNC_VALIDATORS).length).toBe(2);
    expect(calls).toBe(1);
  });
});
