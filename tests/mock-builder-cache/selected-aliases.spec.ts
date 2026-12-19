import {
  Component,
  forwardRef,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@NgModule({})
class TargetModule {}

const TOKEN = new InjectionToken<string>('token');
const SOURCE = new InjectionToken<string>('source');

describe('MockBuilder:selected aliases', () => {
  afterEach(ngMocks.reset);

  it('keeps a local alias when TestBed supplies the same token', async () => {
    @Injectable()
    class LocalService {}
    const alias = new InjectionToken<LocalService>('alias');
    @Component({
      selector: 'local-alias',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [
        LocalService,
        { provide: alias, useExisting: LocalService },
      ],
    })
    class LocalView {}

    const supplied = new LocalService();
    await MockBuilder()
      .keep(LocalView, { shallow: true })
      .keep(LocalService)
      .provide({ provide: alias, useValue: supplied });

    const point = MockRender(LocalView).point;
    expect(ngMocks.get(alias)).toBe(supplied);
    expect(ngMocks.get(point, alias)).toBe(
      ngMocks.get(point, LocalService),
    );
    expect(ngMocks.get(point, alias)).not.toBe(supplied);
  });

  it('keeps a module alias separate from a shallow component provider', async () => {
    @Injectable()
    class State {}
    @Injectable()
    class Alias {}

    @NgModule({
      providers: [State, { provide: Alias, useExisting: State }],
    })
    class AliasModule {}

    @Component({
      selector: 'local-provider',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      template: '',
      providers: [Alias],
    })
    class LocalView {}

    await MockBuilder()
      .keep(LocalView, { shallow: true })
      .keep(AliasModule)
      .keep(State);

    const point = MockRender(LocalView).point;
    const state = ngMocks.get(State);
    expect(ngMocks.get(Alias)).toBe(state);
    expect(ngMocks.get(point, Alias)).not.toBe(state);
  });

  it('resolves a kept wrapper alias only after its override is removed', () => {
    let reads = 0;
    const alias = {
      provide: TOKEN,
      useExisting: forwardRef(() => {
        reads += 1;
        return SOURCE;
      }),
    };
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [alias],
    })
      .keep(TOKEN)
      .provide({ provide: TOKEN, useValue: 'override' })
      .provide({ provide: SOURCE, useValue: 'original' });

    const first = builder.build().imports![0];
    expect(reads).toBe(0);
    const metadata = builder.build();
    expect(metadata.imports![0]).toBe(first);
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(TOKEN)).toBe('override');

    TestBed.resetTestingModule();
    reads = 0;
    const restored = builder.keep(TOKEN).build();
    expect(reads).toBe(1);
    TestBed.configureTestingModule(restored);
    expect(ngMocks.get(TOKEN)).toBe('original');
  });

  it('uses the later module registration without resolving a replaced alias', () => {
    let reads = 0;
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [
        {
          provide: TOKEN,
          useExisting: forwardRef(() => {
            reads += 1;
            return SOURCE;
          }),
        },
      ],
    }).keep({
      ngModule: TargetModule,
      providers: [{ provide: TOKEN, useValue: 'winner' }],
    });

    builder.build();
    const metadata = builder.build();
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(TOKEN)).toBe('winner');
  });

  it('skips an implicitly kept wrapper alias replaced by a supplied value', () => {
    let reads = 0;
    const builder = MockBuilder({
      ngModule: TargetModule,
      providers: [
        {
          provide: TOKEN,
          useExisting: forwardRef(() => {
            reads += 1;
            return SOURCE;
          }),
        },
      ],
    }).provide({ provide: TOKEN, useValue: 'override' });

    builder.build();
    const metadata = builder.build();
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(TOKEN)).toBe('override');
  });
});
