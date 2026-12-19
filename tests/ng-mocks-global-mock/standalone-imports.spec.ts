import { Component, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const LABELS = new InjectionToken<string[]>('labels', {
  providedIn: 'root',
  factory: () => [],
});

@NgModule({
  providers: [{ provide: LABELS, multi: true, useValue: 'feature' }],
})
class ListModule {}

@Component({ standalone: true, template: '' })
class TargetComponent {}

@Component({ standalone: true, imports: [ListModule], template: '' })
class ListComponent {}

describe('ng-mocks-global-mock:standalone imports', () => {
  afterEach(() => ngMocks.globalWipe(LABELS));

  it('uses a provider imported by a standalone override', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    TestBed.overrideComponent(TargetComponent, {
      add: { imports: [ListModule] },
    });

    expect(TestBed.inject(LABELS)).toEqual(['feature']);
  });

  it('restores a global mock when a standalone import is removed', () => {
    ngMocks.globalMock(LABELS);
    ngMocks.defaultMock(LABELS, () => ['mock']);
    TestBed.configureTestingModule({ imports: [ListComponent] });
    TestBed.overrideComponent(ListComponent, {
      remove: { imports: [ListModule] },
    });

    expect(TestBed.inject(LABELS)).toEqual(['mock']);
  });
});
