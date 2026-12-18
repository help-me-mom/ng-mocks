import { Directive, EventEmitter } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

const inputs = ['value: original'];
const outputs = ['changed: originalChange'];

@Directive({
  selector: '[repeatedOverrides]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  inputs,
  outputs,
})
class TargetDirective {
  public value = '';
  public readonly changed = new EventEmitter<string>();
}

describe('mock-render-metadata:repeated-overrides', () => {
  // Angular 9-11 also run these specs with View Engine.
  const target = TargetDirective as typeof TargetDirective & {
    ɵdir?: unknown;
  };
  if (!target.ɵdir) {
    it('needs Ivy declaration metadata', () => {
      expect('ɵdir' in TargetDirective).toBe(false);
    });

    return;
  }

  const template = `
    <div repeatedOverrides first="stale"
         (firstChange)="record('first')" (secondChange)="record('second')"></div>
    <div repeatedOverrides second="current"></div>
  `;
  beforeEach(async () => {
    TestBed.overrideDirective(TargetDirective, {
      set: {
        inputs: ['value: first'],
        outputs: ['changed: firstChange'],
      },
    });
    await TestBed.compileComponents();
    // Read the lazy definition before queuing the next override.
    expect(target.ɵdir).toBeDefined();
    TestBed.overrideDirective(TargetDirective, {
      set: {
        inputs: ['value: second'],
        outputs: ['changed: secondChange'],
      },
    });
  });

  it('restores the original binding arrays on the real directive', () => {
    TestBed.overrideDirective(TargetDirective, {
      set: { inputs, outputs },
    });
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div repeatedOverrides first="stale" (firstChange)="record('first')"
        (originalChange)="record('original')"></div>
       <div repeatedOverrides original="restored"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const [first, second] = ngMocks.findInstances(
      fixture,
      TargetDirective,
    );
    expect(first.value).toBe('');
    expect(second.value).toBe('restored');
    first.changed.emit('sent');
    expect(events).toEqual(['original']);
  });

  it('restores the original binding arrays on a mock created before recompilation', () => {
    TestBed.overrideDirective(TargetDirective, {
      set: { inputs, outputs },
    });
    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(
      `<div repeatedOverrides first="stale" (firstChange)="record('first')"
        (originalChange)="record('original')"></div>
       <div repeatedOverrides original="restored"></div>`,
      { record: (value: string) => events.push(value) },
    );
    const [first, second] = ngMocks.findAll(fixture, 'div');
    const instance = ngMocks.get(first, TargetDirective);
    expect(instance.value).toBeUndefined();
    expect(ngMocks.get(second, TargetDirective).value).toBe(
      'restored',
    );
    instance.changed.emit('sent');
    expect(events).toEqual(['original']);
    expect(ngMocks.input(first, 'first', undefined)).toBeUndefined();
    expect(
      ngMocks.output(first, 'firstChange', undefined),
    ).toBeUndefined();
  });

  it('binds only the second aliases after Angular recompiles the directive', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    const events: string[] = [];
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const [first, second] = ngMocks.findInstances(
      fixture,
      TargetDirective,
    );
    expect(first.value).toBe('');
    expect(second.value).toBe('current');
    first.changed.emit('sent');
    expect(events).toEqual(['second']);
  });

  it('binds only the second aliases on a mock created before recompilation', () => {
    TestBed.configureTestingModule({
      declarations: [MockDirective(TargetDirective)],
    });
    const events: string[] = [];
    const fixture = MockRender(template, {
      record: (value: string) => events.push(value),
    });
    const [first, second] = ngMocks.findAll(fixture, 'div');
    const instance = ngMocks.get(first, TargetDirective);
    expect(instance.value).toBeUndefined();
    expect(ngMocks.get(second, TargetDirective).value).toBe(
      'current',
    );
    instance.changed.emit('sent');
    expect(events).toEqual(['second']);
    expect(ngMocks.input(first, 'first', undefined)).toBeUndefined();
    expect(
      ngMocks.output(first, 'firstChange', undefined),
    ).toBeUndefined();
    expect(ngMocks.output(first, 'secondChange')).toBe(
      instance.changed,
    );
  });
});
