import { Component, EventEmitter, Output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockRenderFactory } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

type Payload = string | ((value: string) => void);

@Component({
  selector: 'target-shared-output',
  standalone: false,
  template: '',
})
class TargetComponent {
  @Output() public readonly changed = new EventEmitter<Payload>();
}

describe('package entries:output payload', () => {
  it('uses the params from a second entry with a cached wrapper', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    const esm = MockRenderFactory(TargetComponent, ['changed']);
    const cjs = commonJs.MockRenderFactory(TargetComponent, [
      'changed',
    ]);
    expect(cjs.declaration).toBe(esm.declaration);
    const params: { changed?: Payload } = { changed: undefined };
    const calls: string[] = [];
    const handler = (value: string) => calls.push(value);
    const fixture = cjs(params);
    const output = fixture.point.componentInstance.changed;

    output.emit(handler);
    expect(fixture.componentInstance.changed).toBe(handler);
    output.emit('next');
    expect(params.changed).toBe('next');
    expect(calls).toEqual([]);
  });

  it('shares an emitted function as data until it is assigned as a callback', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
    const calls: string[] = [];
    let receiver: unknown;
    const payload = function (this: unknown, value: string) {
      receiver = this;
      calls.push(value);
    };
    const params: { changed?: Payload } = { changed: undefined };

    // Distinct binding lists force each entry to generate its own wrapper.
    const esm = MockRenderFactory(TargetComponent, ['changed']);
    const cjs = commonJs.MockRenderFactory(TargetComponent, [
      'changed',
      'extra',
    ]);
    esm.configureTestBed();
    cjs.configureTestBed();
    const first = esm(params);
    const second = cjs(params);

    first.point.componentInstance.changed.emit(payload);
    expect(second.componentInstance.changed).toBe(payload);
    second.point.componentInstance.changed.emit('second');
    expect(calls).toEqual([]);
    expect(params.changed).toBe('second');

    second.componentInstance.changed = payload;
    first.point.componentInstance.changed.emit('third');
    expect(calls).toEqual(['third']);
    expect(receiver).toBe(params);
  });
});
