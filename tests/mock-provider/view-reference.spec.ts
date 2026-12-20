import { Component, forwardRef, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockProvider, ngMocks } from 'ng-mocks';

@Injectable()
class FirstService {}

@Injectable()
class SecondService {}

/**
 * Sharing a forwarded token across providers and viewProviders could change a pending mock's class.
 * Ivy registers each component's providers when it first creates that view.
 * Check that View Engine keeps the class compiled for both views but creates separate instances.
 */
describe('MockProvider:view reference', () => {
  let compiled = FirstService;
  const shared = MockProvider(forwardRef(() => compiled));

  @Component({
    selector: 'compiled-service-host',
    ['standalone' as never]: false,
    template: '',
    providers: [shared],
  })
  class CompiledComponent {}

  // Angular 9–11 also run View Engine. It registers both components at module compilation.
  if (
    !(
      CompiledComponent as typeof CompiledComponent & {
        ɵcmp?: unknown;
      }
    ).ɵcmp
  ) {
    it('keeps independent instances under the class compiled for both components', () => {
      @Component({
        selector: 'compiled-view-host',
        ['standalone' as never]: false,
        template: '',
        viewProviders: [shared],
      })
      class CompiledViewComponent {}

      TestBed.configureTestingModule({
        declarations: [CompiledComponent, CompiledViewComponent],
      });
      const first = TestBed.createComponent(CompiledComponent);
      compiled = SecondService;
      const second = TestBed.createComponent(CompiledViewComponent);

      const initial = ngMocks.get(first.debugElement, FirstService);
      const next = ngMocks.get(second.debugElement, FirstService);
      expect(initial instanceof FirstService).toBe(true);
      expect(next instanceof FirstService).toBe(true);
      expect(next).not.toBe(initial);
    });

    return;
  }

  it('keeps the registered class for a lazy component provider when another view uses the recipe', () => {
    let service = FirstService;
    const provider = MockProvider(forwardRef(() => service));

    @Component({
      selector: 'first-service-host',
      ['standalone' as never]: false,
      template: '',
      providers: [provider],
    })
    class FirstComponent {}

    @Component({
      selector: 'second-service-host',
      ['standalone' as never]: false,
      template: '',
      viewProviders: [provider],
    })
    class SecondComponent {}

    TestBed.configureTestingModule({
      declarations: [FirstComponent, SecondComponent],
    });
    const first = TestBed.createComponent(FirstComponent);
    service = SecondService;
    const second = TestBed.createComponent(SecondComponent);

    expect(
      ngMocks.get(first.debugElement, FirstService) instanceof
        FirstService,
    ).toBe(true);
    expect(
      ngMocks.get(second.debugElement, SecondService) instanceof
        SecondService,
    ).toBe(true);
  });
});
