import { CommonModule } from '@angular/common';
import { forwardRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

/**
 * A forwardRef can return a frozen ModuleWithProviders for a kept module.
 * MockModule must resolve it once and leave the provider list in place.
 * TestBed must still inject the original value.
 */
describe('MockModule:forwarded wrapper', () => {
  it('leaves the provider list of a kept module on its frozen wrapper', () => {
    const providers = [
      { provide: 'forwarded-label', useValue: 'real' },
    ];
    const wrapper = Object.freeze({
      ngModule: CommonModule,
      providers,
    });
    let reads = 0;
    const actual = MockModule(
      forwardRef(() => {
        reads += 1;
        return wrapper;
      }),
    );

    expect(reads).toBe(1);
    expect(wrapper.providers).toBe(providers);
    expect(providers.length).toBe(1);
    TestBed.configureTestingModule({ imports: [actual] });
    expect(ngMocks.get('forwarded-label')).toBe('real');
  });
});
