import { NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockModule, ngMocks } from 'ng-mocks';

@NgModule({ providers: [{ provide: '', useValue: 'real' }] })
class TargetModule {}

describe('ng-mocks-global-keep:string tokens', () => {
  afterEach(() => {
    ngMocks.globalWipe(TargetModule);
    ngMocks.globalWipe('');
  });

  it('keeps an empty string token through its module', async () => {
    ngMocks.globalKeep(TargetModule, true);
    await MockBuilder(undefined, TargetModule);

    expect(ngMocks.get<string>('')).toBe('real');
  });

  it('clears a direct keep for an empty string token through its module', () => {
    ngMocks.globalKeep('');
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    expect(ngMocks.get<string>('')).toBe('real');

    TestBed.resetTestingModule();
    ngMocks.globalWipe(TargetModule, true);
    TestBed.configureTestingModule({
      imports: [MockModule(TargetModule)],
    });
    expect(ngMocks.get<string>('')).toBe('');
  });
});
