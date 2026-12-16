import {
  InjectionToken,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, ngMocks } from 'ng-mocks';

@Pipe({
  name: 'ordered',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class OrderedPipe implements PipeTransform {
  public transform(): string {
    return 'real pipe';
  }
}

const importOrder = new InjectionToken<string>('import order');

@NgModule({ declarations: [OrderedPipe], exports: [OrderedPipe] })
class PipeModule {}

@NgModule({
  imports: [PipeModule],
  providers: [{ provide: importOrder, useValue: 'first' }],
})
class FirstModule {}

@NgModule({
  imports: [PipeModule],
  providers: [{ provide: importOrder, useValue: 'second' }],
})
class SecondModule {}

@NgModule({ imports: [FirstModule] })
class RelayModule {}

@NgModule({
  imports: [FirstModule, SecondModule, RelayModule],
  providers: [OrderedPipe],
})
class ParentModule {}

@NgModule({
  imports: [
    FirstModule,
    SecondModule,
    {
      ngModule: FirstModule,
      providers: [{ provide: importOrder, useValue: 'wrapper' }],
    },
  ],
  providers: [OrderedPipe],
})
class WrappedParentModule {}

@NgModule({
  imports: [
    FirstModule,
    PipeModule,
    {
      ngModule: PipeModule,
      providers: [{ provide: importOrder, useValue: 'wrapper' }],
    },
  ],
})
class ExcludedWrapperModule {}

@NgModule({ imports: [ParentModule], providers: [OrderedPipe] })
class OuterModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('MockModule:cache order', () => {
  beforeEach(() => {
    ngMocks.globalKeep(importOrder);
    ngMocks.globalKeep(OrderedPipe);
    const first = MockModule(FirstModule);
    ngMocks.globalWipe(OrderedPipe);
    ngMocks.globalReplace(FirstModule, first);
    // The two siblings now contain different valid versions of the same pipe.
    MockModule(SecondModule);
  });

  afterEach(() => {
    ngMocks.globalWipe(FirstModule);
    ngMocks.globalWipe(importOrder);
  });

  it('lets the second sibling supply the native Angular provider', () => {
    TestBed.configureTestingModule({ imports: [ParentModule] });
    // Angular visits FirstModule once, even though RelayModule imports it again.
    expect(ngMocks.get(importOrder)).toBe('second');
  });

  it('uses the second sibling when the relay is built with its parent', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(ParentModule)],
    });
    expect(
      ngMocks.findInstance(OrderedPipe).transform(),
    ).toBeUndefined();
  });

  it('uses the same provider when the relay was built before its parent', () => {
    MockModule(RelayModule);
    TestBed.configureTestingModule({
      imports: [MockModule(ParentModule)],
    });
    expect(
      ngMocks.findInstance(OrderedPipe).transform(),
    ).toBeUndefined();
  });

  it('uses the second sibling and still applies a later wrapper provider', () => {
    TestBed.configureTestingModule({
      imports: [MockModule(WrappedParentModule)],
    });
    // The wrapper adds its own provider. Its bare module already appeared before SecondModule.
    expect(ngMocks.get(importOrder)).toBe('wrapper');
    expect(
      ngMocks.findInstance(OrderedPipe).transform(),
    ).toBeUndefined();
  });

  it('omits wrapper providers when the first sibling excluded the bare module', () => {
    ngMocks.globalWipe(FirstModule);
    ngMocks.globalExclude(PipeModule);
    const first = MockModule(FirstModule);
    ngMocks.globalWipe(PipeModule);
    ngMocks.globalReplace(FirstModule, first);

    TestBed.configureTestingModule({
      imports: [MockModule(ExcludedWrapperModule)],
    });
    // Both the bare and wrapped imports reuse the recorded exclusion.
    expect(ngMocks.get(importOrder)).toBe('first');
  });

  it('leaves a wrapper getter idle after a cached sibling excluded its module', () => {
    let reads = 0;
    const wrapper = {
      ngModule: PipeModule,
      get providers() {
        reads += 1;
        return [{ provide: importOrder, useValue: 'wrapper' }];
      },
    };
    @NgModule({ imports: [FirstModule, wrapper] })
    class LazyWrapperModule {}

    ngMocks.globalWipe(FirstModule);
    ngMocks.globalExclude(PipeModule);
    const first = MockModule(FirstModule);
    ngMocks.globalWipe(PipeModule);
    ngMocks.globalReplace(FirstModule, first);

    // The global exclusion has expired. Only the first sibling still records it.
    const current = MockModule(LazyWrapperModule);
    expect(MockModule(LazyWrapperModule)).toBe(current);
    expect(reads).toBe(0);
    TestBed.configureTestingModule({ imports: [current] });
    expect(ngMocks.get(importOrder)).toBe('first');
  });

  it('keeps the same provider when a cached parent is imported again', () => {
    MockModule(RelayModule);
    MockModule(ParentModule);
    TestBed.configureTestingModule({
      imports: [MockModule(OuterModule)],
    });
    expect(
      ngMocks.findInstance(OrderedPipe).transform(),
    ).toBeUndefined();
  });
});
