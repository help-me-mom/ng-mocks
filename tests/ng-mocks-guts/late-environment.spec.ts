import {
  forwardRef,
  InjectionToken,
  makeEnvironmentProviders,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

describe('ng-mocks-guts:late environment providers', () => {
  it('keeps the class order inside an environment provider group', () => {
    class Service {}
    @NgModule({
      providers: [
        { provide: forwardRef(() => late), useValue: 'module' },
      ],
    })
    class GroupedModule {}

    const request = ngMocks.guts([
      GroupedModule,
      { provide: Service, useValue: 'middle' },
      Service,
    ]);
    TestBed.configureTestingModule({
      imports: request.imports,
      providers: [makeEnvironmentProviders(request.providers!)],
    });
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('keeps a late provider inside an environment provider group', () => {
    @NgModule({
      providers: [
        makeEnvironmentProviders([
          { provide: forwardRef(() => late), useValue: 'module' },
        ]),
      ],
    })
    class LateModule {}

    TestBed.configureTestingModule(ngMocks.guts(LateModule));
    const late = new InjectionToken<string>('late');
    expect(ngMocks.get(late)).toBe('module');
  });
});
