import {
  Component,
  forwardRef,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  ControlValueAccessor,
  NG_VALUE_ACCESSOR,
} from '@angular/forms';

import {
  MockBuilder,
  MockRender,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

const fasterWarning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

const CONTROL = new InjectionToken<TargetComponent>('control');

@Component({
  selector: 'target-node-alias',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  providers: [
    {
      provide: CONTROL,
      useExisting: forwardRef(() => TargetComponent),
    },
  ],
})
class TargetComponent {}

@Component({
  selector: 'child-control',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => ChildControl),
      multi: true,
    },
  ],
})
class ChildControl implements ControlValueAccessor {
  public writeValue(): void {}
  public registerOnChange(): void {}
  public registerOnTouched(): void {}
}

@NgModule({ declarations: [ChildControl], exports: [ChildControl] })
class ControlsModule {}

/**
 * Forwarded node aliases must retain their injection scope across resets.
 * Check reuse, changes to the alias target and references that only Angular may resolve.
 */
describe('ngMocks.faster:node alias:forwarded component alias', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses the testing module for a forwarded component alias', async () => {
    let compilations = 0;
    const onCompile = () => {
      compilations += 1;
    };
    await MockBuilder(TargetComponent).beforeCompileComponents(
      onCompile,
    );
    const first = MockRender(TargetComponent).point;
    expect(ngMocks.get(first, CONTROL)).toBe(first.componentInstance);
    TestBed.resetTestingModule();

    await MockBuilder(TargetComponent).beforeCompileComponents(
      onCompile,
    );
    expect(compilations).toBe(1);
    const second = MockRender(TargetComponent).point;
    expect(ngMocks.get(second, CONTROL)).toBe(
      second.componentInstance,
    );
    expect(second.componentInstance).not.toBe(
      first.componentInstance,
    );
  });
});

describe('ngMocks.faster:node alias:mocked self alias', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses the testing module for a mock with a forwarded self alias', async () => {
    let compilations = 0;
    const builder = MockBuilder()
      .mock(TargetComponent)
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    const first = MockRender(TargetComponent).point;
    expect(ngMocks.get(first, CONTROL)).toBe(first.componentInstance);
    TestBed.resetTestingModule();

    await builder;
    expect(compilations).toBe(1);
    const second = MockRender(TargetComponent).point;
    expect(ngMocks.get(second, CONTROL)).toBe(
      second.componentInstance,
    );
    expect(second.componentInstance).not.toBe(
      first.componentInstance,
    );
  });
});

describe('ngMocks.faster:node alias:forwarded value accessor', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('reuses a mocked module with a forwarded value accessor', async () => {
    let compilations = 0;
    const builder = MockBuilder(
      null,
      ControlsModule,
    ).beforeCompileComponents(() => {
      compilations += 1;
    });
    await builder;
    TestBed.resetTestingModule();
    await builder;
    expect(compilations).toBe(1);

    const point = MockRender(ChildControl).point;
    const accessors = ngMocks.get(point, NG_VALUE_ACCESSOR);
    // Older Angular declarations type this multi token as one accessor.
    if (!Array.isArray(accessors)) {
      throw new Error('Expected an array of accessors');
    }
    expect(accessors.length).toBe(1);
    expect(typeof accessors[0].writeValue).toBe('function');
  });
});

describe('ngMocks.faster:node alias:excluded view alias', () => {
  ngMocks.faster();
  ngMocks.throwOnConsole('warn');

  it('leaves an excluded view alias unresolved during reuse checks', async () => {
    let reads = 0;
    const alias = new InjectionToken<object>('alias');
    @Component({
      selector: 'excluded-node-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      viewProviders: [
        {
          provide: alias,
          useExisting: forwardRef(() => {
            reads += 1;
            return ExcludedComponent;
          }),
        },
      ],
    })
    class ExcludedComponent {}

    const builder = MockBuilder()
      .mock(ExcludedComponent)
      .exclude(alias);
    await builder;
    TestBed.resetTestingModule();
    await builder;
    expect(reads).toBe(0);
    const point = MockRender(ExcludedComponent).point;
    expect(ngMocks.get(point, alias, undefined)).toBeUndefined();
  });
});

describe('ngMocks.faster:node alias:explicitly kept alias', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('lets Angular resolve an explicitly kept alias after configuration', async () => {
    let reads = 0;
    const alias = new InjectionToken<object>('alias');
    @Component({
      selector: 'kept-node-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        {
          provide: alias,
          useExisting: forwardRef(() => {
            reads += 1;
            return KeptComponent;
          }),
        },
      ],
    })
    class KeptComponent {}

    const builder = MockBuilder(KeptComponent)
      .keep(alias)
      .keep(NG_MOCKS_ROOT_PROVIDERS);
    // View Engine resolves the alias during compilation. The builder must leave it to Angular.
    builder.build();
    builder.build();
    expect(reads).toBe(0);
    const compiled = await builder;
    const initial = reads;
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();
    reads = 0;
    // Only Angular may resolve this alias, so the builder must recompile.
    expect((await builder) === compiled).toBe(false);
    expect(reads).toBe(initial);
    const point = MockRender(KeptComponent).point;
    expect(ngMocks.get(point, alias)).toBe(point.componentInstance);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});

describe('ngMocks.faster:node alias:changed alias target', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('rebuilds when the forwarded alias selects a different provider', async () => {
    const first = new InjectionToken<string>('first');
    const second = new InjectionToken<string>('second');
    const label = new InjectionToken<string>('label');
    let target = first;
    @Component({
      selector: 'label-node-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        { provide: first, useValue: 'initial' },
        { provide: second, useValue: 'updated' },
        { provide: label, useExisting: forwardRef(() => target) },
      ],
    })
    class LabelComponent {}

    let compilations = 0;
    const builder = MockBuilder(
      LabelComponent,
    ).beforeCompileComponents(() => {
      compilations += 1;
    });
    await builder;
    expect(ngMocks.get(MockRender(LabelComponent).point, label)).toBe(
      'initial',
    );
    TestBed.resetTestingModule();

    await builder;
    expect(compilations).toBe(1);
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    target = second;
    await builder;
    expect(compilations).toBe(2);
    expect(ngMocks.get(MockRender(LabelComponent).point, label)).toBe(
      'updated',
    );
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(fasterWarning);
  });
});
