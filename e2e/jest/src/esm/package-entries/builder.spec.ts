import { Component, inject, Injectable } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import {
  isMockOf,
  NG_MOCKS_GUARDS,
  NG_MOCKS_INTERCEPTORS,
  NG_MOCKS_RESOLVERS,
  NG_MOCKS_ROOT_PROVIDERS,
  ngMocks,
} from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Injectable({ providedIn: 'root' })
class RootService {
  public value = 'root';
}

@Injectable()
class LocalService {
  public value = 'local';
}

@Component({
  selector: 'entry-child',
  standalone: true,
  template: '',
})
class ChildComponent {
  public readonly root = inject(RootService);
}

@Component({
  imports: [ChildComponent],
  providers: [LocalService],
  standalone: true,
  template: '<entry-child></entry-child>',
})
class TargetComponent {
  public readonly local = inject(LocalService);
}

describe('package entries:MockBuilder', () => {
  it('recognizes the same routing and HTTP tokens in both entries', () => {
    expect(commonJs.NG_MOCKS_GUARDS).toBe(NG_MOCKS_GUARDS);
    expect(commonJs.NG_MOCKS_RESOLVERS).toBe(NG_MOCKS_RESOLVERS);
    expect(commonJs.NG_MOCKS_INTERCEPTORS).toBe(
      NG_MOCKS_INTERCEPTORS,
    );
  });

  it('keeps roots in CommonJS with the ESM root providers token', async () => {
    await commonJs
      .MockBuilder(ChildComponent)
      .keep(NG_MOCKS_ROOT_PROVIDERS);
    const child = TestBed.createComponent(ChildComponent);
    expect(child.componentInstance.root.value).toBe('root');
    expect(child.componentInstance.root).toBe(
      TestBed.inject(RootService),
    );
  });

  it('applies and restores a CommonJS local provider override', async () => {
    await commonJs
      .MockBuilder()
      .keep(TargetComponent)
      .mock(LocalService, { value: 'mock' });
    const first = TestBed.createComponent(TargetComponent);
    expect(first.componentInstance.local.value).toBe('mock');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TargetComponent] });
    const second = TestBed.createComponent(TargetComponent);
    expect(second.componentInstance.local.value).toBe('local');
  });

  it('preserves local overrides when CommonJS mixes real and mock imports', async () => {
    // Rebuilding these imports from their classes loses the local provider choice.
    await commonJs
      .MockBuilder()
      .keep(TargetComponent)
      .mock(ChildComponent)
      .mock(LocalService, { value: 'mock' });
    const fixture = TestBed.createComponent(TargetComponent);
    fixture.detectChanges();

    expect(fixture.componentInstance.local.value).toBe('mock');
    const child = ngMocks.findInstance(fixture, ChildComponent);
    expect(isMockOf(child, ChildComponent)).toBe(true);
  });
});
