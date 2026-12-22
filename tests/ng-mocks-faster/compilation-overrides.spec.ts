import {
  Component,
  Directive,
  Injectable,
  InjectionToken,
  NgModule,
  NO_ERRORS_SCHEMA,
  Optional,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const TOKEN = new InjectionToken<string>('mode');
const API = new InjectionToken<string>('api');
const RESULT = new InjectionToken<string>('result');
const warning =
  'ngMocks.faster has zero effect due to changes in testing module between runs';

@Component({
  selector: 'fixed-override',
  template: 'original',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class Owner {}

@Injectable()
class Mode {
  public value = 'later';
}

/**
 * A TestBed override inside the compilation callback is part of the original setup.
 * A stable builder should compile it once and reuse the overridden template after a deferred reset.
 */
describe('ngMocks.faster:compilation overrides', () => {
  ngMocks.faster();

  it('reuses the template configured by the same builder', async () => {
    let compilations = 0;
    const builder = MockBuilder(Owner).beforeCompileComponents(
      bed => {
        compilations += 1;
        bed.overrideComponent(Owner, { set: { template: 'fixed' } });
      },
    );
    const first = await builder;
    expect(ngMocks.formatText(MockRender(Owner))).toBe('fixed');
    TestBed.resetTestingModule();

    const second = await builder;
    expect(compilations).toBe(1);
    expect(first === second).toBe(true);
    expect(ngMocks.formatText(MockRender(Owner))).toBe('fixed');
  });
});

describe('ngMocks.faster:compilation providers', () => {
  ngMocks.faster();

  it('reuses the providers configured by the compilation callback', async () => {
    const builder = MockBuilder().beforeCompileComponents(bed => {
      bed.configureTestingModule({
        providers: [{ provide: TOKEN, useValue: 'base' }],
      });
      bed.overrideProvider(TOKEN, { useValue: 'fixed' });
    });
    const first = await builder;
    expect(ngMocks.get(TOKEN)).toBe('fixed');
    TestBed.resetTestingModule();

    expect((await builder) === first).toBe(true);
    expect(ngMocks.get(TOKEN)).toBe('fixed');
  });
});

describe('ngMocks.faster:additional provider', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards a token added after compilation', async () => {
    const extra = new InjectionToken<string>('extra');
    const builder = MockBuilder().provide({
      provide: TOKEN,
      useValue: 'base',
    });
    const first = await builder;
    TestBed.configureTestingModule({
      providers: [{ provide: extra, useValue: 'added' }],
    });
    // View Engine needs a new module factory to see the additional provider.
    ngMocks.flushTestBed();
    expect(ngMocks.get(extra)).toBe('added');
    expect(console.warn).not.toHaveBeenCalled();
    TestBed.resetTestingModule();

    expect((await builder) === first).toBe(false);
    expect(ngMocks.get(TOKEN)).toBe('base');
    expect(ngMocks.findInstance(extra, undefined)).toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:later component override', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards an override applied outside the compilation callback', async () => {
    let compilations = 0;
    const builder = MockBuilder(Owner).beforeCompileComponents(
      bed => {
        compilations += 1;
        bed.overrideComponent(Owner, { set: { template: 'fixed' } });
      },
    );
    await builder;
    TestBed.overrideComponent(Owner, { set: { template: 'later' } });
    expect(ngMocks.formatText(MockRender(Owner))).toBe('later');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(compilations).toBe(2);
    expect(ngMocks.formatText(MockRender(Owner))).toBe('fixed');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:late schema', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards a schema added after compilation', async () => {
    let compilations = 0;
    const builder = MockBuilder(Owner).beforeCompileComponents(() => {
      compilations += 1;
    });
    const first = await builder;
    TestBed.configureTestingModule({ schemas: [NO_ERRORS_SCHEMA] });
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    expect((await builder) === first).toBe(false);
    expect(compilations).toBe(2);
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:late declaration', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards a directive declared after compilation', async () => {
    @Directive({
      selector: '[late]',
      host: { 'data-late': 'yes' },
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class Late {}

    @Component({
      selector: 'late-owner',
      template: '<div late></div>',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
    })
    class LateOwner {}

    const builder = MockBuilder(LateOwner);
    await builder;
    TestBed.configureTestingModule({ declarations: [Late] });
    ngMocks.flushTestBed();
    const first = TestBed.createComponent(LateOwner);
    expect(
      ngMocks.find(first, 'div').nativeElement.dataset.late,
    ).toBe('yes');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    const second = TestBed.createComponent(LateOwner);
    expect(
      ngMocks.find(second, 'div').nativeElement.dataset.late,
    ).toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:later host override', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards a host attribute added after compilation', async () => {
    const builder = MockBuilder(Owner);
    await builder;
    TestBed.overrideComponent(Owner, {
      set: { host: { 'data-mode': 'later' } },
    });
    // View Engine needs a new module factory to apply the host override.
    ngMocks.flushTestBed();
    const first = TestBed.createComponent(Owner);
    first.detectChanges();
    expect(first.nativeElement.dataset.mode).toBe('later');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    const second = TestBed.createComponent(Owner);
    second.detectChanges();
    expect(second.nativeElement.dataset.mode).toBeUndefined();
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:later testing module template', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('restores the callback template after a testing module override', async () => {
    let compilations = 0;
    const builder = MockBuilder(Owner)
      .provide({ provide: TOKEN, useValue: 'base' })
      .beforeCompileComponents(bed => {
        compilations += 1;
        bed.overrideComponent(Owner, { set: { template: 'fixed' } });
      });
    await builder;
    TestBed.overrideTemplateUsingTestingModule(Owner, 'later');
    expect(ngMocks.formatText(MockRender(Owner))).toBe('later');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(compilations).toBe(2);
    expect(ngMocks.formatText(MockRender(Owner))).toBe('fixed');
    expect(ngMocks.get(TOKEN)).toBe('base');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:provider override after compilation', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('restores the builder provider after overrideProvider', async () => {
    let compilations = 0;
    const builder = MockBuilder(Owner)
      .provide({ provide: TOKEN, useValue: 'base' })
      .beforeCompileComponents(bed => {
        compilations += 1;
        bed.overrideComponent(Owner, { set: { template: 'fixed' } });
      });
    await builder;
    TestBed.overrideProvider(TOKEN, { useValue: 'later' });
    expect(ngMocks.get(TOKEN)).toBe('later');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(compilations).toBe(2);
    expect(ngMocks.get(TOKEN)).toBe('base');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:provider registration after compilation', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('restores the builder provider after a second configureTestingModule', async () => {
    let compilations = 0;
    const builder = MockBuilder(Owner)
      .provide({ provide: TOKEN, useValue: 'base' })
      .beforeCompileComponents(bed => {
        compilations += 1;
        bed.overrideComponent(Owner, { set: { template: 'fixed' } });
      });
    await builder;
    TestBed.configureTestingModule({
      providers: [{ provide: TOKEN, useValue: 'later' }],
    });
    // Rebuild the View Engine module factory before the first injection.
    ngMocks.flushTestBed();
    expect(ngMocks.get(TOKEN)).toBe('later');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(compilations).toBe(2);
    expect(ngMocks.get(TOKEN)).toBe('base');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:optional dependency after compilation', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('restores a missing optional dependency after a late registration', async () => {
    const builder = MockBuilder().provide({
      provide: RESULT,
      deps: [[new Optional(), API]],
      useFactory: (api: string | null) =>
        api === null ? 'absent' : api,
    });
    await builder;
    TestBed.configureTestingModule({
      providers: [{ provide: API, useValue: 'late' }],
    });
    ngMocks.flushTestBed();
    expect(ngMocks.get(RESULT)).toBe('late');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(RESULT)).toBe('absent');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:late module import', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('restores a missing optional dependency after importing a module', async () => {
    @NgModule({ providers: [{ provide: API, useValue: 'late' }] })
    class ApiModule {}

    const builder = MockBuilder().provide({
      provide: RESULT,
      deps: [[new Optional(), API]],
      useFactory: (api: string | null) =>
        api === null ? 'absent' : api,
    });
    await builder;
    TestBed.configureTestingModule({
      imports: [ApiModule],
    });
    ngMocks.flushTestBed();
    expect(ngMocks.get(RESULT)).toBe('late');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(RESULT)).toBe('absent');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:provider from a compilation callback', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('restores a callback provider replaced with a bare class', async () => {
    const builder = MockBuilder().beforeCompileComponents(bed => {
      bed.configureTestingModule({
        providers: [{ provide: Mode, useValue: { value: 'base' } }],
      });
    });
    await builder;
    TestBed.configureTestingModule({ providers: [Mode] });
    // View Engine needs a new module factory to see the additional provider.
    ngMocks.flushTestBed();
    expect(ngMocks.get(Mode).value).toBe('later');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(Mode).value).toBe('base');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:later provider override', () => {
  ngMocks.faster();
  ngMocks.ignoreOnConsole('warn');

  it('discards a late override without a compilation callback', async () => {
    const builder = MockBuilder().provide({
      provide: TOKEN,
      useValue: 'base',
    });
    await builder;
    TestBed.overrideProvider(TOKEN, { useValue: 'later' });
    expect(ngMocks.get(TOKEN)).toBe('later');
    expect(console.warn).not.toHaveBeenCalled();

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(TOKEN)).toBe('base');
    expect(console.warn).toHaveBeenCalledTimes(1);
    expect(console.warn).toHaveBeenCalledWith(warning);
  });
});

describe('ngMocks.faster:retry a compilation override', () => {
  ngMocks.faster();

  it('discards the failed override and reuses the successful attempt', async () => {
    let attempts = 0;
    const builder = MockBuilder(Owner).beforeCompileComponents(
      bed => {
        attempts += 1;
        bed.overrideComponent(Owner, {
          set: { template: `attempt ${attempts}` },
        });
        if (attempts === 1) {
          throw new Error('retry');
        }
      },
    );
    let message = '';
    try {
      await builder;
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).toBe('retry');

    TestBed.resetTestingModule();
    const second = await builder;
    TestBed.resetTestingModule();
    expect((await builder) === second).toBe(true);
    expect(attempts).toBe(2);
    expect(ngMocks.formatText(MockRender(Owner))).toBe('attempt 2');
  });
});
