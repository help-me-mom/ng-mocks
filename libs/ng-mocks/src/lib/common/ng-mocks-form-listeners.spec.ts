import { observeAccessor } from './ng-mocks-form-listeners';

describe('ng-mocks form listeners', () => {
  it('lets an accessor register when the host has no HTMLElement', () => {
    // TestBed needs the browser globals to render. Isolate the registration step.
    const descriptor = Object.getOwnPropertyDescriptor(
      window,
      'HTMLElement',
    )!;
    let registrations = 0;
    const accessor = {
      registerOnChange: () => {
        registrations += 1;
      },
    };

    try {
      Object.defineProperty(window, 'HTMLElement', {
        value: undefined,
      });
      observeAccessor(accessor, () => accessor.registerOnChange());
    } finally {
      Object.defineProperty(window, 'HTMLElement', descriptor);
    }

    expect(registrations).toBe(1);
  });
});
