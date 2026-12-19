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
} from 'ng-mocks';

let calls = 0;

@Injectable({ providedIn: 'root' })
class RootService {
  public constructor() {
    calls += 1;
  }
}

@Injectable()
class LocalService {
  public readonly root = inject(RootService);
}

const VIEW = new InjectionToken<RootService>('view');

@Component({
  selector: 'lazy-node-owner',
  standalone: true,
  template: '',
  providers: [LocalService],
  viewProviders: [
    { provide: VIEW, useFactory: () => inject(RootService) },
  ],
})
class OwnerComponent {}

@Component({
  standalone: true,
  imports: [OwnerComponent],
  template: '<lazy-node-owner></lazy-node-owner>',
})
class HostComponent {}

describe('root-providers:lazy node providers', () => {
  beforeEach(() => {
    calls = 0;
  });

  it('mocks the root first requested by a lazy component provider', async () => {
    await MockBuilder()
      .keep(OwnerComponent, { shallow: false })
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const node = TestBed.createComponent(OwnerComponent).debugElement;
    const local = node.injector.get(LocalService);

    expect(isMockOf(local.root, RootService)).toBe(true);
    expect(node.injector.get(VIEW)).toBe(local.root);
    expect(TestBed.inject(RootService)).toBe(local.root);
    expect(calls).toBe(0);
  });

  it('uses the test-wide policy for a lazy view factory after a scoped keep', async () => {
    await MockBuilder()
      .keep(OwnerComponent, { rootDependencies: 'keep' })
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const node = TestBed.createComponent(OwnerComponent).debugElement;
    const value = node.injector.get(VIEW);

    expect(isMockOf(value, RootService)).toBe(true);
    expect(node.injector.get(LocalService).root).toBe(value);
    expect(calls).toBe(0);
  });

  it('shares the root across repeated views but keeps each local instance separate', async () => {
    await MockBuilder()
      .keep(HostComponent, { shallow: false })
      .mock(NG_MOCKS_ROOT_PROVIDERS);
    const first =
      TestBed.createComponent(HostComponent).debugElement.children[0];
    const second =
      TestBed.createComponent(HostComponent).debugElement.children[0];
    const left = first.injector.get(LocalService);
    const right = second.injector.get(LocalService);

    expect(left).not.toBe(right);
    expect(isMockOf(left.root, RootService)).toBe(true);
    expect(right.root).toBe(left.root);
    expect(calls).toBe(0);
  });

  it('keeps the root for both lazy providers when the builder keeps roots', async () => {
    await MockBuilder()
      .keep(OwnerComponent, { rootDependencies: 'mock' })
      .keep(NG_MOCKS_ROOT_PROVIDERS);
    const node = TestBed.createComponent(OwnerComponent).debugElement;
    expect(calls).toBe(0);
    const value = node.injector.get(VIEW);
    expect(node.injector.get(LocalService).root).toBe(value);
    expect(TestBed.inject(RootService)).toBe(value);
    expect(calls).toBe(1);
  });
});
