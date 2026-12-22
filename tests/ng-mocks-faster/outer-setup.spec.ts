import { InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

/**
 * An outer beforeEach runs before the inner suite's faster hook.
 * Its providers belong to the current test even when the child shares a builder.
 */
describe('ngMocks.faster:outer setup', () => {
  const tags = new InjectionToken<string[]>('tags');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: tags, multi: true, useValue: 'local' }],
    });
    // View Engine compiles before the outer hook supplies this provider.
    ngMocks.flushTestBed();
  });

  describe('shared child builder', () => {
    ngMocks.faster();

    beforeAll(() => MockBuilder());

    it('receives the current registration', () => {
      expect(ngMocks.get(tags)).toEqual(['local']);
    });

    it('does not also receive the preceding registration', () => {
      expect(ngMocks.get(tags)).toEqual(['local']);
    });
  });
});
