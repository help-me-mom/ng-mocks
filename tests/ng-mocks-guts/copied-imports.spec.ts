import { Directive, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockModule, MockRender, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@Directive({
  selector: '[sharedTarget]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SharedDirective {}

@Directive({
  selector: '[privateTarget]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class PrivateDirective {}

@NgModule({
  declarations: [SharedDirective, PrivateDirective],
  providers: [{ provide: LABEL, useValue: 'original' }],
})
class OwnerModule {}

@NgModule({})
class ExtraModule {}

/**
 * Copying imports could lose the choices made by ngMocks.guts when TestBed changed a module.
 * The cases copy, destructure, freeze and reuse imports across overrides and resets.
 * They check which providers and private exports belong to the current request.
 */
describe('ng-mocks-guts:copied imports', () => {
  it('follows a second override through a newly added import', () => {
    @NgModule({})
    class ParentModule {}
    const { imports } = ngMocks.guts(ParentModule, undefined, LABEL);
    TestBed.overrideModule(ParentModule, {
      add: { imports: [ExtraModule] },
    });
    expect(imports).toEqual([ParentModule]);
    TestBed.overrideModule(ExtraModule, {
      add: { imports: [OwnerModule] },
    });
    TestBed.configureTestingModule({ imports: [...imports!] });
    expect(() => ngMocks.get(LABEL)).toThrow();
  });

  it('keeps global exclusions when an override follows a reset', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const { imports } = ngMocks.guts(ExtraModule);
      TestBed.configureTestingModule({ imports });
      TestBed.resetTestingModule();
      TestBed.overrideModule(ExtraModule, {
        add: { imports: [OwnerModule] },
      });
      TestBed.configureTestingModule({ imports: [...imports!] });
      expect(() => ngMocks.get(LABEL)).toThrow();
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('allows the caller to freeze an import list before overriding its module', () => {
    const metadata = ngMocks.guts(ExtraModule, undefined, LABEL);
    Object.freeze(metadata.imports);
    TestBed.overrideModule(ExtraModule, {
      add: { imports: [OwnerModule] },
    });
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(LABEL)).toThrow();
    TestBed.resetTestingModule();
    expect(metadata.imports).toEqual([ExtraModule]);
  });

  it('retains the request when reusing the imports after a TestBed reset', () => {
    const metadata = ngMocks.guts(ExtraModule, undefined, LABEL);
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(LABEL)).toThrow();
    TestBed.resetTestingModule();
    TestBed.overrideModule(ExtraModule, {
      add: { imports: [OwnerModule] },
    });
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });
    expect(() => ngMocks.get(LABEL)).toThrow();
  });

  it('keeps an exclusion on imports destructured before an override', () => {
    const { imports } = ngMocks.guts(ExtraModule, undefined, LABEL);
    TestBed.overrideModule(ExtraModule, {
      add: { imports: [OwnerModule] },
    });
    TestBed.configureTestingModule({ imports: [...imports!] });
    expect(() => ngMocks.get(LABEL)).toThrow();
  });

  it('updates the same imports array when an override follows an earlier read', () => {
    const metadata = ngMocks.guts(ExtraModule, undefined, LABEL);
    const imports = metadata.imports!;
    expect(imports).toEqual([ExtraModule]);
    TestBed.overrideModule(ExtraModule, {
      add: { imports: [OwnerModule] },
    });
    expect(metadata.imports).toBe(imports);
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });
    expect(() => ngMocks.get(LABEL)).toThrow();
  });

  it('allows the caller to replace the imports before reading them', () => {
    const metadata = ngMocks.guts(OwnerModule, undefined, LABEL);
    const imports = [ExtraModule];
    metadata.imports = imports;
    expect(metadata.imports).toBe(imports);
    expect(imports).toEqual([ExtraModule]);
    TestBed.configureTestingModule(metadata);
    expect(() => ngMocks.get(LABEL)).toThrow();
  });

  it('applies a global exclusion to an added module before configuring TestBed', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const metadata = ngMocks.guts(ExtraModule);
      TestBed.overrideModule(ExtraModule, {
        add: { imports: [OwnerModule] },
      });
      TestBed.configureTestingModule(metadata);
      expect(() => ngMocks.get(LABEL)).toThrow();
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('keeps the exclusion on a copy after adding an import to the module', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const metadata = ngMocks.guts(ExtraModule);
      TestBed.overrideModule(ExtraModule, {
        add: { imports: [OwnerModule] },
      });
      TestBed.configureTestingModule({
        imports: [...metadata.imports!],
      });
      expect(() => ngMocks.get(LABEL)).toThrow();
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('keeps the requested provider when adding a mocked import to a copy', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const metadata = ngMocks.guts([OwnerModule, LABEL]);
      TestBed.configureTestingModule({
        imports: [...metadata.imports!, MockModule(ExtraModule)],
      });
      expect(ngMocks.get(LABEL)).toBe('original');
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('carries a requested private export when composing TestBed metadata', () => {
    const metadata = ngMocks.guts([SharedDirective, OwnerModule]);
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
      declarations: [...metadata.declarations!],
      providers: [...metadata.providers!],
    });
    const fixture = MockRender(
      '<div sharedTarget privateTarget></div>',
    );
    expect(
      ngMocks.findInstance(fixture, SharedDirective) instanceof
        SharedDirective,
    ).toBe(true);
    expect(
      ngMocks.findInstance(fixture, PrivateDirective, undefined),
    ).toBeUndefined();
    expect(ngMocks.get(LABEL)).toBe('original');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [OwnerModule] });
    const next = MockRender('<div sharedTarget></div>');
    expect(
      ngMocks.findInstance(next, SharedDirective, undefined),
    ).toBeUndefined();
  });

  it('applies a global exclusion when the bare module import is copied', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const metadata = ngMocks.guts(OwnerModule);
      TestBed.configureTestingModule({
        imports: [...metadata.imports!],
      });
      expect(() => ngMocks.get(LABEL)).toThrow();
    } finally {
      ngMocks.globalWipe(LABEL);
    }

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [OwnerModule] });
    expect(ngMocks.get(LABEL)).toBe('original');
  });

  it('applies a global mock when the bare module import is copied', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    try {
      const metadata = ngMocks.guts(OwnerModule);
      TestBed.configureTestingModule({
        imports: [...metadata.imports!],
      });
      expect(ngMocks.get(LABEL)).toBe('mock');
    } finally {
      ngMocks.globalWipe(LABEL);
      ngMocks.defaultMock(LABEL);
    }
  });

  it('keeps an exclusion on a copied module import only for that request', () => {
    const metadata = ngMocks.guts(OwnerModule, undefined, LABEL);
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });
    expect(() => ngMocks.get(LABEL)).toThrow();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [OwnerModule] });
    expect(ngMocks.get(LABEL)).toBe('original');
  });
});
