import {
  Component,
  ContentChild,
  Directive,
  InjectionToken,
  TemplateRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockInstance,
  MockRender,
  MockService,
  ngMocks,
} from 'ng-mocks';

let reads = 0;

@Directive({
  selector: '[target]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {
  public static readonly options = new Proxy(
    {},
    {
      ownKeys: () => {
        reads += 1;
        return [];
      },
    },
  );

  public read(): string {
    return 'real';
  }
}

@Component({
  selector: 'target-card',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '',
})
class TargetCard {
  public static readonly options = TargetDirective.options;

  @ContentChild('header', {} as never)
  public header?: TemplateRef<string>;
}

describe('auto-spy:declarations', () => {
  ngMocks.faster();
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  it('tracks instance methods without inspecting static declaration data', async () => {
    await MockBuilder().mock(TargetDirective);
    reads = 0;
    MockRender('<div target></div>');

    expect(
      ngMocks.findInstance(TargetDirective).read(),
    ).toBeUndefined();
    expect(reads).toBe(0);
  });

  it('leaves static data alone when a token returns a rendered mock', async () => {
    const token = new InjectionToken<TargetDirective>('alias');
    MockInstance(token, () => ngMocks.findInstance(TargetDirective));
    await MockBuilder().mock(TargetDirective).mock(token);
    MockRender('<div target></div>');
    const directive = ngMocks.findInstance(TargetDirective);

    reads = 0;
    expect(ngMocks.get(token)).toBe(directive);
    expect(reads).toBe(0);
  });

  it('leaves the declaration view alone when a token returns a template', async () => {
    const token = new InjectionToken<TemplateRef<object>>('header');
    // The token is resolved after the template becomes available.
    MockInstance(token, () => header);
    await MockBuilder().mock(TargetDirective).mock(token);
    MockRender(
      '<div target></div><ng-template #header>title</ng-template>',
    );
    const header = ngMocks.findTemplateRef<object>('header');

    reads = 0;
    expect(ngMocks.get(token)).toBe(header);
    expect(reads).toBe(0);
  });

  it('leaves projected templates alone when a token returns a mock component', async () => {
    const token = new InjectionToken<TargetCard>('card');
    MockInstance(token, () => ngMocks.findInstance(TargetCard));
    await MockBuilder().mock(TargetCard).mock(token);
    MockRender(
      '<target-card><ng-template #header>title</ng-template></target-card>',
    );
    const card = ngMocks.findInstance(TargetCard);
    expect(card.header).toBeDefined();

    reads = 0;
    expect(ngMocks.get(token)).toBe(card);
    expect(reads).toBe(0);
  });

  it('leaves rendered views alone when a token returns a mock component', async () => {
    const token = new InjectionToken<TargetCard>('card');
    MockInstance(token, () => ngMocks.findInstance(TargetCard));
    await MockBuilder()
      .mock(TargetCard, { render: { header: true } })
      .mock(token);
    const fixture = MockRender(
      '<target-card><ng-template #header>title</ng-template></target-card>',
    );
    const card = ngMocks.findInstance(TargetCard);
    expect(ngMocks.formatText(fixture)).toBe('title');

    reads = 0;
    expect(ngMocks.get(token)).toBe(card);
    expect(reads).toBe(0);
  });

  it('leaves static data alone when the original template is unresolved', async () => {
    // Keep this template out of the resource queue when compiling the mock.
    await TestBed.compileComponents();
    const templateUrl = 'pending-auto-spy.html';
    class PendingComponent {
      public static readonly options = TargetDirective.options;
    }
    Component({
      selector: 'pending-auto-spy',
      ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
      templateUrl,
    })(PendingComponent);
    TestBed.resetTestingModule();

    await MockBuilder().mock(PendingComponent);
    reads = 0;
    MockRender('<pending-auto-spy></pending-auto-spy>');

    expect(ngMocks.findInstance(PendingComponent)).toBeDefined();
    expect(reads).toBe(0);
  });

  it('tracks an application field with the same name as the constructor link', async () => {
    const token = new InjectionToken<{ __ngMocksCtor: () => string }>(
      'options',
    );
    MockInstance(token, () =>
      MockService({ __ngMocksCtor: () => 'real' }),
    );
    const builder = MockBuilder().mock(token);

    await builder;
    expect(ngMocks.get(token).__ngMocksCtor()).toBeUndefined();
    TestBed.resetTestingModule();

    ngMocks.autoSpy(() => () => 'custom');
    try {
      await builder;
      expect(ngMocks.get(token).__ngMocksCtor()).toBe('custom');
    } finally {
      ngMocks.autoSpy('reset');
    }
  });
});
