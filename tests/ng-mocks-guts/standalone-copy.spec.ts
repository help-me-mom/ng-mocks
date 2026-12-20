import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');

@NgModule({ providers: [{ provide: LABEL, useValue: 'original' }] })
class OwnerModule {}

@Component({
  selector: 'copy-consumer',
  standalone: true,
  imports: [OwnerModule],
  template: 'consumer',
})
class ConsumerComponent {}

@Component({ standalone: true, template: '' })
class TargetComponent {}

/**
 * Copying a standalone component import could lose an exclusion for a module added by TestBed.
 * The tests copy imports before and after the override and check that a later plain import
 * still supplies the original provider.
 */
describe('ng-mocks-guts:standalone copy', () => {
  it('keeps a global exclusion on imports destructured before an override', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const { imports } = ngMocks.guts(TargetComponent);
      TestBed.overrideComponent(TargetComponent, {
        add: { imports: [OwnerModule] },
      });
      TestBed.configureTestingModule({ imports: [...imports!] });
      expect(() => ngMocks.get(LABEL)).toThrow();
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('applies a global exclusion to an import added before configuring TestBed', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const metadata = ngMocks.guts(TargetComponent);
      TestBed.overrideComponent(TargetComponent, {
        add: { imports: [OwnerModule] },
      });
      TestBed.configureTestingModule(metadata);
      expect(() => ngMocks.get(LABEL)).toThrow();
    } finally {
      ngMocks.globalWipe(LABEL);
    }
  });

  it('applies the same exclusion when copying the overridden component import', () => {
    ngMocks.globalExclude(LABEL);
    try {
      const metadata = ngMocks.guts(TargetComponent);
      TestBed.overrideComponent(TargetComponent, {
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

  it('keeps an exclusion on a copied standalone import only for that request', () => {
    const metadata = ngMocks.guts(
      ConsumerComponent,
      undefined,
      LABEL,
    );
    TestBed.configureTestingModule({
      imports: [...metadata.imports!],
    });
    const fixture = MockRender('<copy-consumer></copy-consumer>');
    expect(ngMocks.formatText(fixture)).toBe('consumer');
    expect(() => ngMocks.get(LABEL)).toThrow();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [ConsumerComponent] });
    expect(ngMocks.get(LABEL)).toBe('original');
  });
});
