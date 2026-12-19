import { Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {}

const supplied = new TargetService();

@NgModule({
  providers: [{ provide: TargetService, useValue: supplied }],
})
class ProviderModule {}

@NgModule({})
class EmptyModule {}

@NgModule({ imports: [ProviderModule] })
class ParentModule {}

@NgModule({ imports: [EmptyModule] })
class ConsumerModule {}

describe('ng-mocks-guts:imported providers', () => {
  afterEach(() => {
    ngMocks.globalWipe(ProviderModule);
    ngMocks.globalWipe(EmptyModule);
  });

  it('keeps the service when its provider module is excluded', () => {
    const metadata = ngMocks.guts(
      [ParentModule, TargetService],
      undefined,
      ProviderModule,
    );
    expect(metadata.providers).toEqual([TargetService]);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(TargetService) instanceof TargetService).toBe(
      true,
    );
    expect(ngMocks.get(TargetService)).not.toBe(supplied);
  });

  it('uses the service from the replacement module', () => {
    ngMocks.globalReplace(EmptyModule, ProviderModule);
    const metadata = ngMocks.guts([ConsumerModule, TargetService]);
    expect(metadata.providers).toEqual([]);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(TargetService)).toBe(supplied);
  });

  it('keeps the service when the replacement has no provider', () => {
    ngMocks.globalReplace(ProviderModule, EmptyModule);
    const metadata = ngMocks.guts([ParentModule, TargetService]);
    expect(metadata.providers).toEqual([TargetService]);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(TargetService) instanceof TargetService).toBe(
      true,
    );
    expect(ngMocks.get(TargetService)).not.toBe(supplied);
  });
});
