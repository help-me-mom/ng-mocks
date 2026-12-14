import {
  Directive,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';

import {
  getMockedNgDefOf,
  getSourceOfMock,
  isMockedNgDefOf,
  MockBuilder,
  MockDirective,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[other]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class OtherDirective {}

let reads = 0;

@Directive({
  selector: '[target]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {
  public static get mockOf(): typeof OtherDirective {
    reads += 1;
    return OtherDirective;
  }
}

describe('getMockedNgDefOf:static accessors', () => {
  beforeEach(() => {
    reads = 0;
  });

  it('distinguishes an application getter from mock metadata', () => {
    expect(getSourceOfMock(TargetDirective)).toBe(TargetDirective);
    expect(isMockedNgDefOf(TargetDirective, OtherDirective)).toBe(
      false,
    );
    expect(reads).toBe(0);
  });

  it('finds the generated directive without reading the application getter', () => {
    const mock = MockDirective(TargetDirective);

    expect(mock).not.toBe(TargetDirective);
    expect(getMockedNgDefOf(TargetDirective, 'd')).toBe(mock);
    expect(getSourceOfMock(mock)).toBe(TargetDirective);
    expect(reads).toBe(0);
  });

  it('keeps an alias to a real service with a static getter', async () => {
    @Injectable()
    class Service {
      public static get mockOf(): typeof OtherDirective {
        reads += 1;
        return OtherDirective;
      }
    }

    const alias = new InjectionToken<Service>('alias');
    @NgModule({
      providers: [Service, { provide: alias, useExisting: Service }],
    })
    class TargetModule {}

    await MockBuilder().keep(TargetModule);

    expect(ngMocks.get(alias)).toBe(ngMocks.get(Service));
    expect(reads).toBe(0);
  });
});
