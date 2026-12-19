import {
  Component,
  inject,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  isMockOf,
  MockBuilder,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

let constructions = 0;
let calls = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    constructions += 1;
  }
}

const LABEL = new InjectionToken<string>('label', {
  providedIn: 'root',
  factory: () => {
    calls += 1;
    return 'real';
  },
});

@Component({
  selector: 'first-injection',
  standalone: true,
  template: '',
})
class TargetComponent {
  public readonly service = inject(RootService);
  public readonly label = inject(LABEL);
}

describe('root-providers:first injection', () => {
  beforeEach(() => {
    constructions = 0;
    calls = 0;
    ngMocks.defaultMock(LABEL, () => 'mock');
  });

  afterEach(() => {
    ngMocks.globalWipe(RootService);
    ngMocks.globalWipe(LABEL);
    ngMocks.globalWipe(NG_MOCKS_ROOT_PROVIDERS);
  });

  it('uses the earlier local provider for a standalone field injection', async () => {
    ngMocks.globalMock(RootService);
    const supplied = new RootService();
    TestBed.configureTestingModule({
      providers: [{ provide: RootService, useValue: supplied }],
    });
    await MockBuilder(TargetComponent);
    expect(TestBed.inject(RootService)).toBe(supplied);

    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(target.service).toBe(supplied);
    expect(TestBed.inject(RootService)).toBe(supplied);
    expect(constructions).toBe(1);
  });

  it('lets a later keep restore the original root factory', async () => {
    ngMocks.globalMock(LABEL);
    TestBed.configureTestingModule({});
    await MockBuilder(TargetComponent).keep(LABEL);

    expect(TestBed.inject(LABEL)).toBe('real');
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(target.label).toBe('real');
    expect(calls).toBe(1);
  });

  it('keeps the earlier token when the builder adds global mocks', async () => {
    ngMocks.globalMock(LABEL);
    TestBed.configureTestingModule({
      providers: [{ provide: LABEL, useValue: 'earlier' }],
    });
    await MockBuilder(TargetComponent);
    expect(TestBed.inject(LABEL)).toBe('earlier');

    const target =
      TestBed.createComponent(TargetComponent).componentInstance;
    expect(target.label).toBe('earlier');
    expect(TestBed.inject(LABEL)).toBe('earlier');
    expect(calls).toBe(0);
  });

  it('shares an explicit service mock before the first field injection', async () => {
    await MockBuilder(TargetComponent)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .mock(RootService);
    const service = TestBed.inject(RootService);
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;

    expect(isMockOf(service, RootService)).toBe(true);
    expect(target.service).toBe(service);
    expect(TestBed.inject(RootService)).toBe(service);
    expect(constructions).toBe(0);
  });

  it('applies the default to an explicit token mock before the first field injection', async () => {
    ngMocks.globalMock(NG_MOCKS_ROOT_PROVIDERS);
    await MockBuilder(TargetComponent).mock(LABEL);
    const label = ngMocks.get(LABEL);
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;

    expect(label).toBe('mock');
    expect(target.label).toBe(label);
    expect(ngMocks.get(LABEL)).toBe(label);
    expect(calls).toBe(0);
  });

  it('respects an explicit service keep and an Angular token override on the first request', async () => {
    await MockBuilder(TargetComponent)
      .mock(NG_MOCKS_ROOT_PROVIDERS)
      .keep(RootService);
    TestBed.overrideProvider(LABEL, { useValue: 'override' });
    const service = TestBed.inject(RootService);
    const label = TestBed.inject(LABEL);
    const target =
      TestBed.createComponent(TargetComponent).componentInstance;

    expect(target.service).toBe(service);
    expect(constructions).toBe(1);
    expect(target.label).toBe(label);
    expect(label).toBe('override');
    expect(calls).toBe(0);
  });
});
