import { Component, Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {}

const supplied = new TargetService();

@NgModule({
  providers: [{ provide: TargetService, useValue: supplied }],
})
class ProviderModule {}

@Component({ standalone: true, template: '' })
class TargetComponent {}

@Component({
  standalone: true,
  imports: [ProviderModule],
  template: '',
})
class ConsumerComponent {}

describe('ng-mocks-guts:standalone imports', () => {
  it('uses the service from an added import', () => {
    TestBed.overrideComponent(TargetComponent, {
      add: { imports: [ProviderModule] },
    });
    const metadata = ngMocks.guts([TargetComponent, TargetService]);
    expect(metadata.providers).toEqual([]);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(TargetService)).toBe(supplied);
  });

  it('keeps the service after removing its module', () => {
    TestBed.overrideComponent(ConsumerComponent, {
      remove: { imports: [ProviderModule] },
    });
    const metadata = ngMocks.guts([ConsumerComponent, TargetService]);
    expect(metadata.providers).toEqual([TargetService]);
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(TargetService) instanceof TargetService).toBe(
      true,
    );
    expect(ngMocks.get(TargetService)).not.toBe(supplied);
  });
});
