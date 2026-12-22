/* eslint-disable no-console */

import { Component, OnDestroy } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@Component({
  selector: 'teardown-target',
  ['standalone' as never]: false,
  template: '',
})
class Target implements OnDestroy {
  public error?: Error;
  public destroyed = 0;

  public ngOnDestroy(): void {
    this.destroyed += 1;
    if (this.error) {
      throw this.error;
    }
  }
}

/**
 * TestBed logs fixture destruction errors when rethrowErrors is disabled.
 * The automatic faster cleanup must respect that setting and finish the other fixtures.
 */
describe('ngMocks.faster:fixture teardown', () => {
  let original: typeof console.error;
  let messages: string[];
  let first: Target;
  let second: Target;

  // The inner suite runs the faster cleanup before this assertion.
  afterEach(() => {
    ngMocks.stubMember(console, 'error', original);
    expect(messages).toEqual(['Error during cleanup of component']);
    expect(first.destroyed).toBe(1);
    expect(second.destroyed).toBe(1);
  });

  describe('disabled rethrow', () => {
    ngMocks.faster();

    it('reports the failed fixture to Angular without rethrowing', () => {
      original = console.error;
      messages = [];
      ngMocks.stubMember(console, 'error', (message: string) =>
        messages.push(message),
      );
      TestBed.configureTestingModule({
        declarations: [Target],
        teardown: { destroyAfterEach: true, rethrowErrors: false },
      });
      first = TestBed.createComponent(Target).componentInstance;
      second = TestBed.createComponent(Target).componentInstance;
      second.error = new Error('fixture destruction');
      expect(first.destroyed).toBe(0);
      expect(second.destroyed).toBe(0);
    });
  });

  describe('retained module', () => {
    ngMocks.faster();

    it('respects disabled rethrow while retaining the module', () => {
      original = console.error;
      messages = [];
      ngMocks.stubMember(console, 'error', (message: string) =>
        messages.push(message),
      );
      TestBed.configureTestingModule({
        declarations: [Target],
        teardown: { destroyAfterEach: false, rethrowErrors: false },
      });
      first = TestBed.createComponent(Target).componentInstance;
      second = TestBed.createComponent(Target).componentInstance;
      second.error = new Error('fixture destruction');
      expect(first.destroyed).toBe(0);
      expect(second.destroyed).toBe(0);
    });
  });
});
