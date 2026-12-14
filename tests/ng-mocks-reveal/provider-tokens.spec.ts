import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockDirective, MockRender, ngMocks } from 'ng-mocks';

@Directive({
  selector: '[attached]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

let calls = 0;

@Directive({
  selector: '[providerOnly]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [
    {
      provide: TargetDirective,
      useFactory: () => {
        calls += 1;
        return new TargetDirective();
      },
    },
  ],
})
class ProviderDirective {}

describe('ng-mocks-reveal:provider tokens', () => {
  beforeEach(() => {
    calls = 0;
  });

  it('does not read static accessors on the queried directive', () => {
    @Directive({
      selector: '[queried]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class QueriedDirective {}
    TestBed.configureTestingModule({
      declarations: [QueriedDirective, TargetDirective],
    });
    const fixture = MockRender(
      '<div attached></div><span queried></span>',
    );
    let reads = 0;
    Object.defineProperty(QueriedDirective, 'mockOf', {
      get: () => {
        reads += 1;
        return TargetDirective;
      },
    });

    const span = ngMocks.find(fixture, 'span');
    expect(ngMocks.find(fixture, QueriedDirective)).toBe(span);
    expect(ngMocks.reveal(fixture, QueriedDirective)).toBe(span);
    expect(reads).toBe(0);
  });

  it('does not read static accessors on unrelated directives', () => {
    @Directive({
      selector: '[unrelated]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class UnrelatedDirective {}
    TestBed.configureTestingModule({
      declarations: [UnrelatedDirective, TargetDirective],
    });
    const fixture = MockRender(
      '<div unrelated></div><span attached></span>',
    );
    let reads = 0;
    Object.defineProperty(UnrelatedDirective, 'mockOf', {
      get: () => {
        reads += 1;
        return TargetDirective;
      },
    });

    const span = ngMocks.find(fixture, 'span');
    expect(ngMocks.find(fixture, TargetDirective)).toBe(span);
    expect(ngMocks.reveal(fixture, TargetDirective)).toBe(span);
    expect(reads).toBe(0);
  });

  it('finds only the element with the attached directive', () => {
    TestBed.configureTestingModule({
      declarations: [ProviderDirective, TargetDirective],
    });
    const fixture = MockRender(
      '<div providerOnly></div><span attached></span>',
    );
    const span = ngMocks.find(fixture, 'span');

    expect(ngMocks.find(fixture, TargetDirective)).toBe(span);
    expect(ngMocks.findAll(fixture, TargetDirective)).toEqual([span]);
    expect(ngMocks.reveal(fixture, TargetDirective)).toBe(span);
    expect(calls).toBe(0);

    // The directive token remains available for explicit injection.
    const div = ngMocks.find(fixture, 'div');
    expect(
      div.injector.get(TargetDirective) instanceof TargetDirective,
    ).toBe(true);
    expect(calls).toBe(1);
  });

  it('reveals the attached mock without instantiating the other provider', () => {
    TestBed.configureTestingModule({
      declarations: [
        ProviderDirective,
        MockDirective(TargetDirective),
      ],
    });
    const fixture = MockRender(
      '<div providerOnly></div><ng-container attached #actual></ng-container>',
    );
    const actual = ngMocks.reveal(fixture, '#actual');

    expect(ngMocks.reveal(fixture, TargetDirective)).toBe(actual);
    expect(ngMocks.revealAll(fixture, TargetDirective)).toEqual([
      actual,
    ]);
    expect(calls).toBe(0);
  });

  it('keeps provider lookups for a plain service class', () => {
    class Service {}
    TestBed.configureTestingModule({
      declarations: [ProviderDirective],
    }).overrideDirective(ProviderDirective, {
      set: { providers: [Service] },
    });
    const fixture = MockRender('<div providerOnly></div>');
    const div = ngMocks.find(fixture, 'div');

    expect(ngMocks.find(fixture, Service)).toBe(div);
    expect(ngMocks.reveal(fixture, Service)).toBe(div);
  });

  it('ignores a template that only provides the directive token', () => {
    TestBed.configureTestingModule({
      declarations: [ProviderDirective, TargetDirective],
    });
    const fixture = MockRender(
      '<ng-template providerOnly></ng-template>',
    );

    expect(
      ngMocks.findTemplateRef(fixture, TargetDirective, undefined),
    ).toBeUndefined();
    expect(
      ngMocks.findTemplateRefs(fixture, TargetDirective),
    ).toEqual([]);
    expect(calls).toBe(0);
  });

  it('finds the original directive under its generated selector', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    const fixture = MockRender(TargetDirective);

    expect(ngMocks.find(fixture, TargetDirective)).toBe(
      fixture.point,
    );
    expect(ngMocks.reveal(fixture, TargetDirective)).toBe(
      fixture.point,
    );
  });
});
