import {
  Component,
  Directive,
  Injectable,
  InjectionToken,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');
const VIEW = new InjectionToken<string>('view');
const initial = { provide: LABEL, useValue: 'initial' };

@Injectable()
class TargetService {
  public read(): string {
    return 'real';
  }
}

@Component({
  selector: 'target-node',
  template: '',
  providers: [TargetService, initial],
  viewProviders: [
    TargetService,
    { provide: VIEW, useValue: 'initial' },
  ],
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetComponent {}

@Directive({
  selector: '[targetNode]',
  providers: [TargetService, initial],
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

/**
 * Reapplying cached providers could undo a TestBed override or leave a local service mocked.
 * Check additions, replacements and removals on components, directives and viewProviders.
 * A later keep must restore the service without changing neighboring providers.
 */
describe('MockBuilder:node overrides', () => {
  afterEach(ngMocks.reset);

  it('restores a real view service when the second configuration keeps it', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(TargetComponent).mock(TargetService).build(),
    );
    TestBed.configureTestingModule(
      MockBuilder().keep(TargetComponent).keep(TargetService).build(),
    );
    const injector =
      TestBed.createComponent(TargetComponent).debugElement.injector;
    expect(injector.get(TargetService).read()).toBe('real');
    expect(injector.get(VIEW)).toBe('initial');
  });

  it('restores a real directive provider beside a TestBed addition', () => {
    TestBed.overrideDirective(TargetDirective, {
      add: { providers: [{ provide: LABEL, useValue: 'latest' }] },
    });
    TestBed.configureTestingModule(
      MockBuilder().keep(TargetDirective).mock(TargetService).build(),
    );
    TestBed.configureTestingModule(
      MockBuilder().keep(TargetDirective).keep(TargetService).build(),
    );
    const fixture = MockRender('<div targetNode></div>');
    const injector = ngMocks.find(fixture, TargetDirective).injector;
    expect(injector.get(TargetService).read()).toBe('real');
    expect(injector.get(LABEL)).toBe('latest');
  });

  it('retains a component provider added beside a mocked service', async () => {
    TestBed.overrideComponent(TargetComponent, {
      add: { providers: [{ provide: LABEL, useValue: 'latest' }] },
    });
    await MockBuilder().keep(TargetComponent).mock(TargetService);
    const injector =
      TestBed.createComponent(TargetComponent).debugElement.injector;
    expect(injector.get(TargetService).read()).toBeUndefined();
    expect(injector.get(LABEL)).toBe('latest');
  });

  it('retains a directive provider added between configurations', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(TargetDirective).mock(TargetService).build(),
    );
    TestBed.overrideDirective(TargetDirective, {
      add: { providers: [{ provide: LABEL, useValue: 'latest' }] },
    });
    TestBed.configureTestingModule(
      MockBuilder().keep(TargetDirective).keep(TargetService).build(),
    );
    const fixture = MockRender('<div targetNode></div>');
    const injector = ngMocks.find(fixture, TargetDirective).injector;
    expect(injector.get(TargetService).read()).toBe('real');
    expect(injector.get(LABEL)).toBe('latest');
  });

  it('retains a view provider added between configurations', () => {
    TestBed.configureTestingModule(
      MockBuilder().keep(TargetComponent).mock(TargetService).build(),
    );
    TestBed.overrideComponent(TargetComponent, {
      add: { viewProviders: [{ provide: VIEW, useValue: 'latest' }] },
    });
    TestBed.configureTestingModule(
      MockBuilder().keep(TargetComponent).keep(TargetService).build(),
    );
    const injector =
      TestBed.createComponent(TargetComponent).debugElement.injector;
    expect(injector.get(TargetService).read()).toBe('real');
    expect(injector.get(VIEW)).toBe('latest');
  });

  it('uses the view providers set after a cached build', async () => {
    const builder = MockBuilder()
      .keep(TargetComponent)
      .mock(TargetService);
    builder.build();
    TestBed.overrideComponent(TargetComponent, {
      set: {
        viewProviders: [
          TargetService,
          { provide: VIEW, useValue: 'latest' },
        ],
      },
    });
    await builder;
    const injector =
      TestBed.createComponent(TargetComponent).debugElement.injector;
    expect(injector.get(TargetService).read()).toBeUndefined();
    expect(injector.get(VIEW)).toBe('latest');
    expect(injector.get(LABEL)).toBe('initial');
  });

  it('leaves a removed directive provider out when mocking its sibling', async () => {
    TestBed.overrideDirective(TargetDirective, {
      remove: { providers: [initial] },
    });
    await MockBuilder().keep(TargetDirective).mock(TargetService);
    const fixture = MockRender('<div targetNode></div>');
    const injector = ngMocks.find(fixture, TargetDirective).injector;
    expect(injector.get(TargetService).read()).toBeUndefined();
    expect(injector.get(LABEL, null)).toBeNull();
  });
});
