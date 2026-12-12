import {
  Component,
  Directive,
  Input,
  NgModule,
  TemplateRef,
  ViewContainerRef,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[show]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ShowDirective {
  public constructor(
    protected templateRef: TemplateRef<any>,
    protected viewContainerRef: ViewContainerRef,
  ) {}

  @Input('show') public set setValue(value: any) {
    if (value) {
      this.viewContainerRef.createEmbeddedView(this.templateRef);
    } else {
      this.viewContainerRef.clear();
    }
  }
}

@Directive({
  selector: '[hide]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class HideDirective {
  public constructor(
    protected templateRef: TemplateRef<any>,
    protected viewContainerRef: ViewContainerRef,
  ) {}

  @Input('hide') public set setValue(value: any) {
    if (value) {
      this.viewContainerRef.createEmbeddedView(this.templateRef);
    } else {
      this.viewContainerRef.clear();
    }
  }
}

@Component({
  selector: 'target-971',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: `
    <ng-container *show="flag">:show:{{ content }}:</ng-container>
    <ng-container *hide="flag">:hide:{{ content }}:</ng-container>
  `,
})
class TargetComponent {
  @Input() public readonly content: string | null = null;
  @Input() public readonly flag: boolean | null = null;
}

@NgModule({
  declarations: [TargetComponent, ShowDirective, HideDirective],
})
class TargetModule {}

// sets config
ngMocks.defaultConfig(ShowDirective, {
  render: true,
});

// removes config
ngMocks.defaultConfig(HideDirective, {
  render: true,
});
ngMocks.defaultConfig(HideDirective);

// @see https://github.com/help-me-mom/ng-mocks/issues/971#issuecomment-902467724
describe('issue-971:MockBuilder', () => {
  beforeEach(() => MockBuilder(TargetComponent, TargetModule));

  it('renders structural directives', () => {
    const fixture = MockRender(TargetComponent, {
      content: 'target',
    });

    expect(ngMocks.formatText(fixture)).toEqual(':show:target:');
  });
});

describe('issue-971:globalWipe', () => {
  afterEach(() => ngMocks.defaultConfig(HideDirective));

  it('uses a render default registered after caching the directive', () => {
    const retained = MockDirective(HideDirective);
    ngMocks.defaultConfig(HideDirective, { render: true });
    TestBed.configureTestingModule({
      declarations: [
        TargetComponent,
        MockDirective(ShowDirective),
        retained,
      ],
    });

    const fixture = MockRender(TargetComponent, {
      content: 'target',
    });
    expect(ngMocks.formatText(fixture)).toMatch(
      /^:show:target:\s*:hide:target:$/,
    );
  });

  it('clears the render default for a retained directive', () => {
    ngMocks.defaultConfig(HideDirective, { render: true });
    const retained = MockDirective(HideDirective);
    ngMocks.globalWipe(HideDirective);
    TestBed.configureTestingModule({
      declarations: [
        TargetComponent,
        MockDirective(ShowDirective),
        retained,
      ],
    });

    const fixture = MockRender(TargetComponent, {
      content: 'target',
    });
    expect(ngMocks.formatText(fixture)).toBe(':show:target:');
  });

  it('clears a render default before the first build', async () => {
    TestBed.resetTestingModule();
    ngMocks.defaultConfig(HideDirective, { render: true });
    ngMocks.globalWipe(HideDirective);
    await MockBuilder(TargetComponent, TargetModule);

    const fixture = MockRender(TargetComponent, {
      content: 'target',
    });
    expect(ngMocks.formatText(fixture)).toBe(':show:target:');
  });

  it('clears the render setting only for the wiped directive', async () => {
    ngMocks.defaultConfig(HideDirective, {
      render: { $implicit: 'visible' },
    });
    MockBuilder(TargetComponent, TargetModule).build();
    ngMocks.globalWipe(HideDirective);
    await MockBuilder(TargetComponent, TargetModule);

    const fixture = MockRender(TargetComponent, {
      content: 'target',
    });
    expect(ngMocks.formatText(fixture)).toBe(':show:target:');
  });
});

describe('issue-971:TestBed', () => {
  beforeEach(() =>
    TestBed.configureTestingModule({
      declarations: [
        TargetComponent,
        MockDirective(ShowDirective),
        MockDirective(HideDirective),
      ],
    }),
  );

  it('renders structural directives', () => {
    const fixture = MockRender(TargetComponent, {
      content: 'target',
    });

    expect(ngMocks.formatText(fixture)).toEqual(':show:target:');
  });
});

describe('issue-971:masked render default', () => {
  ngMocks.faster();

  afterEach(() => ngMocks.globalWipe(HideDirective));

  it('retains the compiled module when a local render option overrides a wiped default', async () => {
    ngMocks.defaultConfig(HideDirective, { render: false });
    let compilations = 0;
    const builder = MockBuilder(TargetComponent, TargetModule)
      .mock(HideDirective, { render: true })
      .beforeCompileComponents(() => {
        compilations += 1;
      });
    await builder;
    TestBed.resetTestingModule();

    ngMocks.globalWipe(HideDirective);
    await builder;
    const fixture = MockRender(TargetComponent, {
      content: 'target',
    });
    expect(ngMocks.formatText(fixture)).toMatch(
      /^:show:target:\s*:hide:target:$/,
    );
    expect(compilations).toBe(1);
  });
});
