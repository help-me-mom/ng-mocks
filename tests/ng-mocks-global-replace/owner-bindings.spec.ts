import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'button[style],button[type="reset"]',
  ['standalone' as never]: false,
  template: 'original',
})
class ActionComponent {}

/**
 * View Engine and Ivy use different selector values for some button bindings.
 * Compare replacements with Angular's matches for static and bound attributes.
 * Check that class and style bindings still render on the expected buttons.
 */
describe('ng-mocks-global-replace:owner bindings', () => {
  // View Engine matches both the static style and the binding expression.
  // A replacement that renders those buttons again would be recursive.
  if (
    !(ActionComponent as typeof ActionComponent & { ɵcmp?: unknown })
      .ɵcmp
  ) {
    it('replaces buttons selected by their style and binding expression in View Engine', async () => {
      @Component({
        selector: 'button[style],button[type="reset"]',
        ['standalone' as never]: false,
        template: 'replacement',
      })
      class ActionReplacementComponent {}
      @Component({
        selector: 'action-page',
        ['standalone' as never]: false,
        template:
          '<button style="color: red">Edit</button><button [type]="reset">Reset</button>',
      })
      class ActionPageComponent {
        public reset = 'reset';
      }
      @NgModule({
        declarations: [ActionComponent, ActionPageComponent],
        exports: [ActionComponent, ActionPageComponent],
      })
      class ActionModule {}
      @NgModule({
        imports: [ActionModule],
        declarations: [ActionReplacementComponent],
        exports: [ActionReplacementComponent, ActionPageComponent],
      })
      class ActionOwnerModule {}

      TestBed.configureTestingModule({ imports: [ActionModule] });
      expect(
        ngMocks.findInstances(
          MockRender(ActionPageComponent),
          ActionComponent,
        ).length,
      ).toBe(2);
      TestBed.resetTestingModule();
      await MockBuilder(ActionOwnerModule).replace(
        ActionComponent,
        ActionReplacementComponent,
      );
      const fixture = MockRender(ActionPageComponent);
      expect(
        ngMocks.findInstances(fixture, ActionReplacementComponent)
          .length,
      ).toBe(2);
      expect(ngMocks.findInstances(fixture, ActionComponent)).toEqual(
        [],
      );
    });

    return;
  }

  it('keeps static styling separate from the attribute used by the replacement', async () => {
    @Component({
      selector: 'button[edit],button[style]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class EditComponent {}
    @Component({
      selector: 'edit-options',
      ['standalone' as never]: false,
      template: '<button style="color: red">Options</button>',
    })
    class EditOptionsComponent {}
    @Component({
      selector: 'button[edit],button[style]',
      ['standalone' as never]: false,
      template: '<edit-options></edit-options>',
    })
    class EditReplacementComponent {
      public editReplacementComponentStaticStyle() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template: '<button edit></button>',
    })
    class EditPageComponent {}
    @NgModule({
      declarations: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
      exports: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
    })
    class EditModule {}
    @NgModule({
      imports: [EditModule],
      declarations: [EditReplacementComponent],
      exports: [EditReplacementComponent, EditPageComponent],
    })
    class EditOwnerModule {}
    TestBed.configureTestingModule({ imports: [EditModule] });
    expect(ngMocks.formatText(MockRender(EditOptionsComponent))).toBe(
      'Options',
    );
    TestBed.resetTestingModule();
    await MockBuilder(EditOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    const fixture = MockRender(EditPageComponent);
    expect(ngMocks.formatText(fixture)).toBe('Options');
    expect(
      ngMocks.findInstance(fixture, EditOptionsComponent) instanceof
        EditOptionsComponent,
    ).toBe(true);
  });

  it('uses the rendered class and style bindings without treating them as selector attributes', async () => {
    @Component({
      selector:
        'button[edit],button[style],button[class],button.action',
      ['standalone' as never]: false,
      template: 'original',
    })
    class EditComponent {}
    @Component({
      selector: 'edit-options',
      ['standalone' as never]: false,
      template:
        '<button [style]="css">Style</button><button [class]="theme">Class</button><button class="action {{theme}}">Action</button>',
    })
    class EditOptionsComponent {
      public css = 'color: red';
      public theme = 'dark';
    }
    @Component({
      selector:
        'button[edit],button[style],button[class],button.action',
      ['standalone' as never]: false,
      template: '<edit-options></edit-options>',
    })
    class EditReplacementComponent {
      public editReplacementComponentBoundStyle() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template: '<button edit></button>',
    })
    class EditPageComponent {}
    @NgModule({
      declarations: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
      exports: [
        EditComponent,
        EditOptionsComponent,
        EditPageComponent,
      ],
    })
    class BoundStyleModule {}
    @NgModule({
      imports: [BoundStyleModule],
      declarations: [EditReplacementComponent],
      exports: [EditReplacementComponent, EditPageComponent],
    })
    class BoundStyleOwnerModule {}

    TestBed.configureTestingModule({ imports: [BoundStyleModule] });
    const control = MockRender(EditOptionsComponent);
    expect(ngMocks.formatText(ngMocks.find(control, 'button'))).toBe(
      'Style',
    );
    expect(
      ngMocks.formatText(ngMocks.find(control, 'button.dark')),
    ).toBe('Class');
    expect(
      ngMocks.formatText(ngMocks.find(control, 'button.action')),
    ).toBe('Action');
    TestBed.resetTestingModule();
    await MockBuilder(BoundStyleOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    const fixture = MockRender(EditPageComponent);
    const options = ngMocks.find(fixture, EditOptionsComponent);
    expect(ngMocks.formatText(ngMocks.find(options, 'button'))).toBe(
      'Style',
    );
    expect(
      ngMocks.formatText(ngMocks.find(options, 'button.dark')),
    ).toBe('Class');
    expect(
      ngMocks.formatText(ngMocks.find(options, 'button.action')),
    ).toBe('Action');
  });

  it('uses the static selector value even when the property is also bound', async () => {
    @Component({
      selector: 'button[type="reset"]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class ResetComponent {}
    @Component({
      selector: 'button[type="reset"]',
      ['standalone' as never]: false,
      template: 'replacement',
    })
    class ResetReplacementComponent {
      public resetReplacementComponentStaticType() {}
    }
    @Component({
      selector: 'reset-page',
      ['standalone' as never]: false,
      template: '<button type="reset" [type]="currentType"></button>',
    })
    class ResetPageComponent {
      public currentType = 'button';
    }
    @Component({
      selector: 'alternate-page',
      ['standalone' as never]: false,
      template: '<button [type]="currentType" type="reset"></button>',
    })
    class AlternatePageComponent {
      public currentType = 'button';
    }
    @NgModule({
      declarations: [
        ResetComponent,
        ResetPageComponent,
        AlternatePageComponent,
      ],
      exports: [
        ResetComponent,
        ResetPageComponent,
        AlternatePageComponent,
      ],
    })
    class StaticTypeModule {}
    @NgModule({
      imports: [StaticTypeModule],
      declarations: [ResetReplacementComponent],
      exports: [
        ResetReplacementComponent,
        ResetPageComponent,
        AlternatePageComponent,
      ],
    })
    class StaticTypeOwnerModule {}

    TestBed.configureTestingModule({ imports: [StaticTypeModule] });
    const control = MockRender(
      '<reset-page></reset-page><alternate-page></alternate-page>',
    );
    expect(
      ngMocks.findInstances(control, ResetComponent).length,
    ).toBe(2);
    expect(
      ngMocks.findAll(control, 'button[type="button"]').length,
    ).toBe(2);
    TestBed.resetTestingModule();
    await MockBuilder(StaticTypeOwnerModule).replace(
      ResetComponent,
      ResetReplacementComponent,
    );
    const fixture = MockRender(
      '<reset-page></reset-page><alternate-page></alternate-page>',
    );
    expect(
      ngMocks.findInstances(fixture, ResetReplacementComponent)
        .length,
    ).toBe(2);
    expect(
      ngMocks.findAll(fixture, 'button[type="button"]').length,
    ).toBe(2);
  });

  it('distinguishes a bound value from a static selector value', async () => {
    @Component({
      selector: 'button[type="reset"]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class ResetComponent {}
    @Component({
      selector: 'reset-options',
      ['standalone' as never]: false,
      template: '<button [type]="reset">Options</button>',
    })
    class ResetOptionsComponent {
      public reset = 'reset';
    }
    @Component({
      selector: 'button[type="reset"]',
      ['standalone' as never]: false,
      template: '<reset-options></reset-options>',
    })
    class ResetReplacementComponent {
      public resetReplacementComponentBoundType() {}
    }
    @Component({
      selector: 'reset-page',
      ['standalone' as never]: false,
      template: '<button type="reset"></button>',
    })
    class ResetPageComponent {}
    @NgModule({
      declarations: [
        ResetComponent,
        ResetOptionsComponent,
        ResetPageComponent,
      ],
      exports: [
        ResetComponent,
        ResetOptionsComponent,
        ResetPageComponent,
      ],
    })
    class ResetModule {}
    @NgModule({
      imports: [ResetModule],
      declarations: [ResetReplacementComponent],
      exports: [ResetReplacementComponent, ResetPageComponent],
    })
    class ResetOwnerModule {}
    TestBed.configureTestingModule({ imports: [ResetModule] });
    expect(
      ngMocks.formatText(MockRender(ResetOptionsComponent)),
    ).toBe('Options');
    TestBed.resetTestingModule();
    await MockBuilder(ResetOwnerModule).replace(
      ResetComponent,
      ResetReplacementComponent,
    );
    const fixture = MockRender(ResetPageComponent);
    expect(ngMocks.formatText(fixture)).toBe('Options');
    expect(
      ngMocks.findInstance(fixture, ResetOptionsComponent) instanceof
        ResetOptionsComponent,
    ).toBe(true);
  });
});
