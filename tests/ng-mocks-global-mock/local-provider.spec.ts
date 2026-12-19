import {
  Component,
  Directive,
  forwardRef,
  Inject,
  InjectionToken,
  Injector,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockDirective,
  MockProvider,
  ngMocks,
} from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');
const LABELS = new InjectionToken<string[]>('labels');

@NgModule({ providers: [{ provide: LABEL, useValue: 'module' }] })
class LabelModule {}

@Directive({
  selector: '[child]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ChildDirective {}

@Component({
  selector: 'target-local-provider',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '<span child></span>',
})
class TargetComponent {
  public constructor(@Inject(LABEL) public label: string) {}
}

describe('ng-mocks-global-mock:local provider', () => {
  beforeEach(() => {
    ngMocks.globalMock(LABEL);
    ngMocks.defaultMock(LABEL, () => 'default');
  });
  afterEach(() => {
    ngMocks.globalWipe(LABEL);
    ngMocks.globalWipe(LABELS);
  });

  it('uses the supplied token when the declarations are real', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, ChildDirective],
      providers: [{ provide: LABEL, useValue: 'local' }],
    });

    const target = TestBed.createComponent(TargetComponent);
    expect(target.componentInstance.label).toBe('local');
  });

  it('reads the imports from a non-enumerable configuration property', () => {
    const setup = Object.defineProperty({}, 'imports', {
      value: [LabelModule],
    });
    TestBed.configureTestingModule(setup);
    expect(ngMocks.get(LABEL)).toBe('module');
  });

  it('keeps the supplied token when a child is mocked', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
      providers: [{ provide: LABEL, useValue: 'local' }],
    });

    const target = TestBed.createComponent(TargetComponent);
    expect(target.componentInstance.label).toBe('local');
  });

  it('keeps the local token without enabling the mocked child factory', () => {
    let calls = 0;
    @Directive({
      selector: '[child]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [
        {
          provide: LABEL,
          useFactory: () => {
            calls += 1;
            return 'child';
          },
        },
      ],
    })
    class ScopedDirective {}

    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ScopedDirective)],
      providers: [{ provide: LABEL, useValue: 'local' }],
    });
    const target = TestBed.createComponent(TargetComponent);
    target.detectChanges();

    expect(target.componentInstance.label).toBe('local');
    expect(ngMocks.find(target, 'span').injector.get(LABEL)).toBe(
      'default',
    );
    expect(calls).toBe(0);
  });

  it('keeps a token registered before the mixed declarations', () => {
    TestBed.configureTestingModule({
      providers: [{ provide: LABEL, useValue: 'earlier' }],
    });
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
    });

    const target = TestBed.createComponent(TargetComponent);
    expect(target.componentInstance.label).toBe('earlier');
  });

  it('supplies a global token independently of the mocked child provider', () => {
    @Directive({
      selector: '[child]',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      providers: [{ provide: LABEL, useValue: 'child' }],
    })
    class ScopedDirective {}

    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ScopedDirective)],
    });
    const target = TestBed.createComponent(TargetComponent);
    target.detectChanges();

    expect(target.componentInstance.label).toBe('default');
    expect(ngMocks.find(target, 'span').injector.get(LABEL)).toBe(
      'default',
    );
  });

  it('recognizes the local registration behind a forwarded token', () => {
    let reads = 0;
    const token = forwardRef(() => {
      reads += 1;
      return LABEL;
    });
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
      providers: [{ provide: token, useValue: 'forwarded' }],
    });

    expect(reads).toBe(0);
    const target = TestBed.createComponent(TargetComponent);
    expect(target.componentInstance.label).toBe('forwarded');
  });

  it('waits for injector creation before reading a forwarded MockProvider token', () => {
    let reads = 0;
    const config = MockBuilder().build();
    config.providers!.push(
      MockProvider(
        forwardRef(() => {
          reads += 1;
          return LABEL;
        }),
        'local',
        'useValue',
      ),
    );
    TestBed.configureTestingModule(config);
    expect(reads).toBe(0);
    TestBed.configureTestingModule({});
    expect(reads).toBe(0);

    expect(ngMocks.get(LABEL)).toBe('local');
  });

  it('keeps a forwarded token from the earlier testing module', () => {
    TestBed.configureTestingModule({
      providers: [
        { provide: forwardRef(() => LABEL), useValue: 'earlier' },
      ],
    });
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
    });

    expect(ngMocks.get(LABEL)).toBe('earlier');
  });

  it('respects explicit multi providers on a builder', async () => {
    ngMocks.globalMock(LABELS);
    await MockBuilder().provide({
      provide: LABELS,
      multi: true,
      useValue: 'local',
    });

    expect(ngMocks.get(LABELS)).toEqual(['local']);
  });

  it('respects a multi provider appended to the built metadata', () => {
    ngMocks.globalMock(LABELS);
    const metadata = MockBuilder().build();
    metadata.providers!.push({
      provide: LABELS,
      multi: true,
      useValue: 'added',
    });
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(LABELS)).toEqual(['added']);
  });

  it('respects a multi provider with a token getter', () => {
    ngMocks.globalMock(LABELS);
    const metadata = MockBuilder().build();
    metadata.providers!.push({
      get provide() {
        return LABELS;
      },
      multi: true,
      useValue: 'added',
    });
    TestBed.configureTestingModule(metadata);

    expect(ngMocks.get(LABELS)).toEqual(['added']);
  });

  it('respects a local multi provider next to a nested builder list', () => {
    ngMocks.globalMock(LABELS);
    const metadata = MockBuilder().build();
    TestBed.configureTestingModule({
      providers: [
        metadata.providers!,
        { provide: LABELS, multi: true, useValue: 'added' },
      ],
    });

    expect(ngMocks.get(LABELS)).toEqual(['added']);
  });

  it('keeps the nested builder providers when a child is mocked', () => {
    ngMocks.globalMock(LABELS);
    const metadata = MockBuilder(TargetComponent)
      .mock(ChildDirective)
      .build();
    TestBed.configureTestingModule({
      ...metadata,
      providers: [
        metadata.providers!,
        { provide: LABELS, multi: true, useValue: 'added' },
      ],
    });

    expect(ngMocks.get(LABELS)).toEqual(['added']);
    expect(
      TestBed.createComponent(TargetComponent).componentInstance
        .label,
    ).toBe('default');
  });

  it('respects a multi provider registered after the built metadata', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule(MockBuilder().build());
    TestBed.configureTestingModule({
      providers: [
        { provide: LABELS, multi: true, useValue: 'later' },
      ],
    });

    expect(ngMocks.get(LABELS)).toEqual(['later']);
  });

  it('excludes an earlier global default for a token without a factory', async () => {
    TestBed.configureTestingModule(MockBuilder().build());
    await MockBuilder().exclude(LABEL);

    expect(ngMocks.get(Injector).get(LABEL, 'missing')).toBe(
      'missing',
    );
  });

  it('restores a token without a factory when TestBed removes its module provider', async () => {
    await MockBuilder(LabelModule).beforeCompileComponents(bed =>
      bed.overrideModule(LabelModule, { set: { providers: [] } }),
    );

    expect(ngMocks.get(LABEL)).toBe('default');
  });

  it('keeps an explicit builder mock ahead of the global default', () => {
    TestBed.configureTestingModule(
      MockBuilder().mock(LABEL, 'specific').build(),
    );
    expect(ngMocks.get(LABEL)).toBe('specific');
  });

  it('preserves the order of local multi providers', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
      providers: [
        { provide: LABELS, multi: true, useValue: 'first' },
        [{ provide: LABELS, multi: true, useValue: 'last' }],
      ],
    });

    expect(ngMocks.get(LABELS)).toEqual(['first', 'last']);
  });

  it('accepts a forwarded multi token without adding a singleton', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
      providers: [
        {
          provide: forwardRef(() => LABELS),
          multi: true,
          useValue: 'local',
        },
      ],
    });

    expect(ngMocks.get(LABELS)).toEqual(['local']);
  });

  it('accepts multi providers registered after the mixed declarations', () => {
    ngMocks.globalMock(LABELS);
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: LABELS, multi: true, useValue: 'first' },
        { provide: LABELS, multi: true, useValue: 'last' },
      ],
    });

    expect(ngMocks.get(LABELS)).toEqual(['first', 'last']);
  });

  it('applies the global mock when no local token is supplied', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
    });
    const target = TestBed.createComponent(TargetComponent);
    expect(target.componentInstance.label).toBe('default');
  });

  it('keeps the default across successive testing module setups', () => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent, MockDirective(ChildDirective)],
    });
    TestBed.configureTestingModule({});
    TestBed.configureTestingModule({});

    expect(ngMocks.get(LABEL)).toBe('default');
  });
});
