import { forwardRef, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockProvider, ngMocks } from 'ng-mocks';

@Injectable()
class FirstService {
  public read(): string {
    return 'first';
  }
}

@Injectable()
class SecondService {
  public read(): string {
    return 'second';
  }
}

describe('MockProvider:builder reference', () => {
  afterEach(() => {
    ngMocks.defaultMock(FirstService);
    ngMocks.defaultMock(SecondService);
  });

  it('uses the class selected by each build for its provider and its default', () => {
    ngMocks.defaultMock(FirstService, () => ({
      read: () => 'first mock',
    }));
    ngMocks.defaultMock(SecondService, () => ({
      read: () => 'second mock',
    }));
    let service = FirstService;
    const builder = MockBuilder().provide(
      MockProvider(forwardRef(() => service)),
    );
    const first = builder.build();
    service = SecondService;
    TestBed.configureTestingModule(first);
    const initial = ngMocks.get(FirstService);
    expect(initial instanceof FirstService).toBe(true);
    expect(initial.read()).toBe('first mock');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(builder.build());
    const next = ngMocks.get(SecondService);
    expect(next instanceof SecondService).toBe(true);
    expect(next.read()).toBe('second mock');
    expect(initial.read()).toBe('first mock');
  });
});
