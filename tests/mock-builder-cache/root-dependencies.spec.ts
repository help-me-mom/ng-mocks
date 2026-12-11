import { Component, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  IMockBuilderConfigKeep,
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

@Injectable({ providedIn: 'root' })
class RootService {
  public readonly name = 'real';
}

@Component({
  selector: 'cache-root-dependencies',
  standalone: true,
  template: '',
})
class TargetComponent {
  public readonly service = inject(RootService);
}

describe('MockBuilder:cached root dependencies', () => {
  afterEach(() => {
    ngMocks.defaultConfig(TargetComponent);
    ngMocks.reset();
  });

  it('rebuilds when a declaration default is added or cleared', () => {
    const builder = MockBuilder(TargetComponent).keep(
      NG_MOCKS_ROOT_PROVIDERS,
    );
    builder.build();
    ngMocks.defaultConfig(TargetComponent, {
      rootDependencies: 'mock',
    });

    TestBed.configureTestingModule(builder.build());
    const mocked =
      TestBed.createComponent(TargetComponent).componentInstance
        .service;
    expect(isMockOf(mocked, RootService)).toBe(true);

    TestBed.resetTestingModule();
    // Build again before clearing the default so a cached mock policy exists.
    builder.build();
    ngMocks.defaultConfig(TargetComponent);

    TestBed.configureTestingModule(builder.build());
    const kept =
      TestBed.createComponent(TargetComponent).componentInstance
        .service;
    expect(kept.name).toBe('real');
  });

  it('uses the updated setting when the same options object is registered again', () => {
    const options: IMockBuilderConfigKeep = {
      rootDependencies: 'keep',
    };
    const builder = MockBuilder(TargetComponent);
    ngMocks.defaultConfig(TargetComponent, options);
    builder.build();

    options.rootDependencies = 'mock';
    ngMocks.defaultConfig(TargetComponent, options);
    TestBed.configureTestingModule(builder.build());

    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(isMockOf(target.service, RootService)).toBe(true);
  });

  it('inherits the default for an undefined local option with or without a cached build', () => {
    ngMocks.defaultConfig(TargetComponent, {
      rootDependencies: 'keep',
    });
    const builder = MockBuilder().keep(TargetComponent, {
      rootDependencies: undefined,
    });
    TestBed.configureTestingModule(builder.build());
    const cold =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(cold.service.name).toBe('real');

    TestBed.resetTestingModule();
    MockBuilder().keep(TargetComponent, {}).build();
    TestBed.configureTestingModule(builder.build());
    const warm =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(warm.service.name).toBe('real');
  });
});
