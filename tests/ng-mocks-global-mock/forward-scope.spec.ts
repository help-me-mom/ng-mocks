import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('forwarded', {
  providedIn: forwardRef(() => TargetModule),
  factory: () => 'original',
});

@NgModule({})
class TargetModule {}

describe('ng-mocks-global-mock:forwarded scope', () => {
  afterEach(() => ngMocks.globalWipe(LABEL));

  it('recognizes a forwarded module scope', async () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    await MockBuilder(TargetModule);
    expect(TestBed.inject(LABEL)).toBe('mock');
  });

  it('recognizes a forwarded scope in TestBed imports', () => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'mock');
    TestBed.configureTestingModule({ imports: [TargetModule] });
    expect(TestBed.inject(LABEL)).toBe('mock');
  });
});
