import { Component, Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {
  public read(): string {
    return 'real';
  }
}

@NgModule({ providers: [TargetService] })
class OwnerModule {}

@Component({ standalone: true, template: '' })
class HostComponent {}

@Component({ standalone: true, imports: [OwnerModule], template: '' })
class ConsumerComponent {}

/**
 * A cached standalone build could miss a new import or inspect providers from a removed one.
 * Check shallow mocks, explicit keeps and exclusions for static and added imports.
 * Resetting TestBed must restore the original imports for the next build.
 */
describe('MockBuilder:standalone import overrides', () => {
  afterEach(ngMocks.reset);

  it('restores a kept standalone import on a second configuration', () => {
    TestBed.configureTestingModule(
      MockBuilder(ConsumerComponent).build(),
    );
    TestBed.configureTestingModule(
      MockBuilder().keep(ConsumerComponent).keep(OwnerModule).build(),
    );
    const injector =
      TestBed.createComponent(ConsumerComponent).debugElement
        .injector;
    expect(injector.get(TargetService).read()).toBe('real');
  });

  it('mocks the service from a static standalone import', async () => {
    await MockBuilder(ConsumerComponent);
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('mocks the service from an import added by TestBed', async () => {
    TestBed.overrideComponent(HostComponent, {
      add: { imports: [OwnerModule] },
    });
    await MockBuilder(HostComponent);
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('mocks an import added after caching the standalone build', async () => {
    MockBuilder(HostComponent).build();
    TestBed.overrideComponent(HostComponent, {
      add: { imports: [OwnerModule] },
    });
    await MockBuilder(HostComponent);
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('keeps the added import when shallow is false', async () => {
    TestBed.overrideComponent(HostComponent, {
      add: { imports: [OwnerModule] },
    });
    await MockBuilder().keep(HostComponent, { shallow: false });
    expect(ngMocks.get(TargetService).read()).toBe('real');
  });

  it('excludes a provider added after a build of the kept host', () => {
    const builder = MockBuilder()
      .keep(HostComponent)
      .exclude(TargetService);
    builder.build();
    TestBed.overrideComponent(HostComponent, {
      add: { imports: [OwnerModule] },
    });
    TestBed.configureTestingModule(builder.build());
    expect(() => ngMocks.get(TargetService)).toThrow();
  });

  it('mocks the original import after resetting a shallow override', async () => {
    TestBed.overrideComponent(ConsumerComponent, {
      set: { imports: [] },
    });
    await MockBuilder(ConsumerComponent);
    expect(() => ngMocks.get(TargetService)).toThrow();
    TestBed.resetTestingModule();
    await MockBuilder(ConsumerComponent);
    expect(ngMocks.get(TargetService).read()).toBeUndefined();
  });

  it('skips the original providers when TestBed clears the imports', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return TargetService;
          },
          useClass: TargetService,
        },
      ],
    })
    class ClearedImportsModule {}
    @Component({
      standalone: true,
      imports: [ClearedImportsModule],
      template: '',
    })
    class TargetComponent {}

    TestBed.overrideComponent(TargetComponent, {
      set: { imports: undefined },
    });
    const before = reads;
    MockBuilder().keep(TargetComponent).build();
    expect(reads).toBe(before);
  });

  it('does not inspect providers from a removed import', () => {
    let reads = 0;
    @NgModule({
      providers: [
        {
          get provide() {
            reads += 1;
            return TargetService;
          },
          useClass: TargetService,
        },
      ],
    })
    class RemovedModule {}
    @Component({
      standalone: true,
      imports: [RemovedModule],
      template: '',
    })
    class TargetComponent {}

    TestBed.overrideComponent(TargetComponent, {
      remove: { imports: [RemovedModule] },
    });
    const before = reads;
    MockBuilder(TargetComponent).build();
    expect(reads).toBe(before);
  });
});
