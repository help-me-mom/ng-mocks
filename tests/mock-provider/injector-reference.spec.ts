import { forwardRef, Injectable, Injector } from '@angular/core';

import { MockProvider } from 'ng-mocks';

@Injectable()
class FirstService {}

@Injectable()
class SecondService {}

/**
 * A shared forward reference could give parentless injectors the same service key.
 * Check that Injector.create keeps each registration and that repeating one multi provider
 * yields two entries for the same mock instance.
 */
describe('MockProvider:injector reference', () => {
  it('resolves a repeated multi recipe to the original service class', () => {
    const provider = Object.assign(
      MockProvider(forwardRef(() => FirstService)),
      { multi: true },
    );
    const injector = Injector.create({
      providers: [provider, provider],
    });
    const values: object = injector.get(FirstService);
    expect(Array.isArray(values) ? values.length : 0).toBe(2);
    expect(
      Array.isArray(values) && values[0] instanceof FirstService,
    ).toBe(true);
    expect(Array.isArray(values) && values[0] === values[1]).toBe(
      true,
    );
  });

  it('keeps independent keys in two injectors created without a parent', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));
    const first = Injector.create({ providers: [provider] });
    service = SecondService;
    const second = Injector.create({ providers: [provider] });

    expect(first.get(FirstService) instanceof FirstService).toBe(
      true,
    );
    expect(second.get(SecondService) instanceof SecondService).toBe(
      true,
    );
  });
});
