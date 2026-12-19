import { Component, Output } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject, Subject } from 'rxjs';

import { MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'subject-editor',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class EditorComponent {
  @Output('saved') public readonly updates = new Subject<string>();
  @Output() public readonly changes = this.updates.asObservable();
  @Output() public optional?: Subject<string>;
  @Output() public readonly status = new BehaviorSubject('initial');
  @Output() public readonly progressChanged = {
    next: (value: string) => this.updates.next(value),
    subscribe: this.updates.subscribe.bind(this.updates),
  };
}

describe('ng-mocks-output:subject', () => {
  it('returns an uninitialized output without substituting the fallback', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
    });
    MockRender('<subject-editor></subject-editor>');

    expect(
      ngMocks.output('subject-editor', 'optional', 'missing'),
    ).toBeUndefined();
  });

  it('leaves read-only observables unchanged', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
    });
    MockRender('<subject-editor></subject-editor>');
    const child = ngMocks.find(EditorComponent);

    expect(
      ngMocks.output(child, 'changes') ===
        child.componentInstance.changes,
    ).toBe(true);
  });

  it('supports an output that exposes only next and subscribe', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
    });
    const values: string[] = [];
    MockRender(
      '<subject-editor (progressChanged)="values.push($event)"></subject-editor>',
      { values },
    );
    const output = ngMocks.output<string>(
      'subject-editor',
      'progressChanged',
    );
    output.emit('first');

    expect(values).toEqual(['first']);
    expect(output.complete).toBeUndefined();
  });

  it('notifies a subscriber added after the first next call', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
    });
    MockRender('<subject-editor></subject-editor>');
    const output = ngMocks.output<string>('subject-editor', 'saved');
    const observed: string[] = [];

    output.next('first');
    const subscription = output.subscribe((value: string) =>
      observed.push(value),
    );
    output.next('second');
    subscription.unsubscribe();
    expect(observed).toEqual(['second']);
  });

  it('updates and completes the original stateful subject', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
    });
    MockRender('<subject-editor></subject-editor>');
    const child = ngMocks.find(EditorComponent);
    const status = child.componentInstance.status;
    const output = ngMocks.output<string>(child, 'status');
    let completed = 0;
    status.subscribe({
      complete: () => {
        completed += 1;
      },
    });

    output.next('updated');
    expect(status.value).toBe('updated');
    output.complete();
    expect(completed).toBe(1);
    status.next('ignored');
    expect(status.isStopped).toBe(true);
  });

  it('emits through the subscribed subject without changing it', () => {
    TestBed.configureTestingModule({
      declarations: [EditorComponent],
    });
    const values: string[] = [];
    MockRender(
      '<subject-editor (saved)="values.push($event)"></subject-editor>',
      { values },
    );
    const child = ngMocks.find(EditorComponent);
    const updates = child.componentInstance.updates;
    const output = ngMocks.output<string>(child, 'saved');
    const observed: string[] = [];
    const subscription = output.subscribe((value: string) =>
      observed.push(value),
    );

    output.emit('first');
    subscription.unsubscribe();
    updates.next('second');

    expect(values).toEqual(['first', 'second']);
    expect(observed).toEqual(['first']);
    expect(ngMocks.output('subject-editor', 'saved')).toBe(output);
    expect(child.componentInstance.updates).toBe(updates);
    expect('emit' in updates).toBe(false);
  });
});
