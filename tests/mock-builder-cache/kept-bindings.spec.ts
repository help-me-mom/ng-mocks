import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isNgDef, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

describe('MockBuilder:kept bindings', () => {
  it('resolves dependencies without rereading the original input list', () => {
    const inputs = ['value: first', 'extra: second'];
    @Directive({
      selector: '[keptBindings]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      inputs,
    })
    class KeptDirective {
      public value?: string;
      public extra?: string;
    }

    // Prime the declaration before observing reads during dependency resolution.
    expect(isNgDef(KeptDirective, 'd')).toBe(true);
    let reads = 0;
    Object.defineProperty(inputs, 0, {
      get: () => {
        reads += 1;
        return 'value: first';
      },
    });
    const metadata = MockBuilder().keep(KeptDirective).build();
    expect(reads).toBe(0);

    // Angular still needs the two aliases when it compiles the template.
    TestBed.configureTestingModule(metadata);
    const fixture = MockRender(
      '<span keptBindings first="one" second="two"></span>',
    );
    const instance = ngMocks.findInstance(fixture, KeptDirective);
    expect(instance.value).toBe('one');
    expect(instance.extra).toBe('two');
  });
});
