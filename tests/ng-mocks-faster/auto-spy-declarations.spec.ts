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

/**
 * A reference to a rendering declaration can lead spy discovery into unrelated template state.
 * Check that changing the factory only rebuilds a module that retains an affected spy.
 */
describe('ngMocks.faster:auto-spy:declarations', () => {
  ngMocks.ignoreOnConsole('warn');
  MockInstance.scope();

  beforeEach(() => ngMocks.autoSpy('default'));
  afterEach(() => ngMocks.autoSpy('reset'));

  describe('static directive data', () => {
    ngMocks.faster();

    it('tracks instance methods without inspecting static declaration data', async () => {
      const builder = MockBuilder().mock(TargetDirective);
      const compiled = await builder;
      reads = 0;
      MockRender('<div target></div>');

      expect(
        ngMocks.findInstance(TargetDirective).read(),
      ).toBeUndefined();
      expect(reads).toBe(0);
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(reads).toBe(0);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('rendered directive token', () => {
    ngMocks.faster();

    it('leaves static data alone when a token returns a rendered mock', async () => {
      const token = new InjectionToken<TargetDirective>('alias');
      MockInstance(token, () =>
        ngMocks.findInstance(TargetDirective),
      );
      const builder = MockBuilder().mock(TargetDirective).mock(token);
      const compiled = await builder;
      MockRender('<div target></div>');
      const directive = ngMocks.findInstance(TargetDirective);

      reads = 0;
      expect(ngMocks.get(token)).toBe(directive);
      expect(reads).toBe(0);
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(reads).toBe(0);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('template reference', () => {
    ngMocks.faster();

    it('leaves the declaration view alone when a token returns a template', async () => {
      const token = new InjectionToken<TemplateRef<object>>('header');
      // The token is resolved after the template becomes available.
      MockInstance(token, () => header);
      const builder = MockBuilder().mock(TargetDirective).mock(token);
      const compiled = await builder;
      MockRender(
        '<div target></div><ng-template #header>title</ng-template>',
      );
      const header = ngMocks.findTemplateRef<object>('header');

      reads = 0;
      expect(ngMocks.get(token)).toBe(header);
      expect(reads).toBe(0);
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(reads).toBe(0);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('projected template', () => {
    ngMocks.faster();

    it('leaves projected templates alone when a token returns a mock component', async () => {
      const token = new InjectionToken<TargetCard>('card');
      MockInstance(token, () => ngMocks.findInstance(TargetCard));
      const builder = MockBuilder().mock(TargetCard).mock(token);
      const compiled = await builder;
      MockRender(
        '<target-card><ng-template #header>title</ng-template></target-card>',
      );
      const card = ngMocks.findInstance(TargetCard);
      expect(card.header).toBeDefined();

      reads = 0;
      expect(ngMocks.get(token)).toBe(card);
      expect(reads).toBe(0);
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(reads).toBe(0);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('rendered template', () => {
    ngMocks.faster();

    it('leaves rendered views alone when a token returns a mock component', async () => {
      const token = new InjectionToken<TargetCard>('card');
      MockInstance(token, () => ngMocks.findInstance(TargetCard));
      const builder = MockBuilder()
        .mock(TargetCard, { render: { header: true } })
        .mock(token);
      const compiled = await builder;
      const fixture = MockRender(
        '<target-card><ng-template #header>title</ng-template></target-card>',
      );
      const card = ngMocks.findInstance(TargetCard);
      expect(ngMocks.formatText(fixture)).toBe('title');

      reads = 0;
      expect(ngMocks.get(token)).toBe(card);
      expect(reads).toBe(0);
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(reads).toBe(0);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('unresolved original template', () => {
    ngMocks.faster();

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

      const builder = MockBuilder().mock(PendingComponent);
      const compiled = await builder;
      reads = 0;
      MockRender('<pending-auto-spy></pending-auto-spy>');

      expect(ngMocks.findInstance(PendingComponent)).toBeDefined();
      expect(reads).toBe(0);
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(reads).toBe(0);
      expect(console.warn).not.toHaveBeenCalled();
    });
  });

  describe('constructor link collision', () => {
    ngMocks.faster();

    it('tracks an application field with the same name as the constructor link', async () => {
      const token = new InjectionToken<{
        __ngMocksCtor: () => string;
      }>('options');
      MockInstance(token, () =>
        MockService({ __ngMocksCtor: () => 'real' }),
      );
      const builder = MockBuilder().mock(token);

      const compiled = await builder;
      expect(ngMocks.get(token).__ngMocksCtor()).toBeUndefined();
      TestBed.resetTestingModule();
      expect((await builder) === compiled).toBe(true);
      expect(console.warn).not.toHaveBeenCalled();
      TestBed.resetTestingModule();

      ngMocks.autoSpy(() => () => 'custom');
      try {
        await builder;
        expect(ngMocks.get(token).__ngMocksCtor()).toBe('custom');
      } finally {
        ngMocks.autoSpy('reset');
      }
      expect(console.warn).toHaveBeenCalledTimes(1);
      expect(console.warn).toHaveBeenCalledWith(
        'ngMocks.faster has zero effect due to changes in testing module between runs',
      );
    });
  });
});
