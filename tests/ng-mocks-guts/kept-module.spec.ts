import { Directive, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockRender, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@Directive({
  selector: '[targetLabel]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

@NgModule({
  declarations: [TargetDirective],
  exports: [TargetDirective],
  providers: [{ provide: LABEL, useValue: 'original' }],
})
class TargetModule {}

@NgModule({ imports: [TargetModule] })
class EntryModule {}

describe('ng-mocks-guts:kept module', () => {
  beforeEach(() => {
    ngMocks.globalKeep(TargetModule);
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
  });

  afterEach(() => {
    ngMocks.globalWipe(TargetModule);
    ngMocks.globalWipe(TargetDirective);
    ngMocks.globalWipe(LABEL);
  });

  it('applies a global token mock inside a globally kept module', () => {
    TestBed.configureTestingModule(ngMocks.guts(null, EntryModule));
    expect(ngMocks.get(LABEL)).toBe('mock');
  });

  it('applies a global token mock inside a locally kept module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(TargetModule, EntryModule),
    );
    expect(ngMocks.get(LABEL)).toBe('mock');
  });

  it('applies a global directive mock inside a kept module', () => {
    ngMocks.globalMock(TargetDirective);
    TestBed.configureTestingModule(ngMocks.guts(null, EntryModule));
    MockRender('<div targetLabel></div>');
    expect(
      isMockOf(
        ngMocks.findInstance(TargetDirective),
        TargetDirective,
      ),
    ).toBe(true);
  });

  it('applies the global directive mock when only the kept wrapper is copied', () => {
    ngMocks.globalWipe(LABEL);
    ngMocks.globalMock(TargetDirective);
    const metadata = ngMocks.guts(null, { ngModule: TargetModule });
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });
    MockRender('<div targetLabel></div>');

    expect(
      isMockOf(
        ngMocks.findInstance(TargetDirective),
        TargetDirective,
      ),
    ).toBe(true);
    expect(ngMocks.get(LABEL)).toBe('original');
  });

  it('applies a local exclusion inside a globally kept module', () => {
    TestBed.configureTestingModule(
      ngMocks.guts(null, EntryModule, LABEL),
    );
    expect(() => ngMocks.get(LABEL)).toThrow();
  });

  it('leaves a globally excluded wrapper unread inside a kept parent', () => {
    let reads = 0;
    const token = new InjectionToken<string>('excluded');
    const wrapper = {
      ngModule: EntryModule,
      get providers() {
        reads += 1;
        return [{ provide: token, useValue: 'excluded' }];
      },
    };
    @NgModule({ imports: [wrapper] })
    class KeptParentModule {}

    ngMocks.globalExclude(EntryModule);
    try {
      TestBed.configureTestingModule(ngMocks.guts(KeptParentModule));
      expect(reads).toBe(0);
      expect(() => ngMocks.get(token)).toThrow();
    } finally {
      ngMocks.globalWipe(EntryModule);
    }
  });

  it('mocks an explicit wrapper token when the module is kept globally', () => {
    const token = new InjectionToken<string>('wrapper');
    const wrapper = {
      ngModule: TargetModule,
      providers: [{ provide: token, useValue: 'configured' }],
    };
    TestBed.configureTestingModule(
      ngMocks.guts(null, [wrapper, token]),
    );
    expect(ngMocks.get(token)).toBe('');
    expect(wrapper.providers[0].useValue).toBe('configured');
  });

  it('honors a local token keep inside a globally kept module', () => {
    TestBed.configureTestingModule(ngMocks.guts(LABEL, EntryModule));
    expect(ngMocks.get(LABEL)).toBe('original');
  });
});
