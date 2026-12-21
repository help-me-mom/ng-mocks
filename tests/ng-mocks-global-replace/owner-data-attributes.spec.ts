import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

/**
 * Treating a literal data-bind-disabled attribute as a disabled binding
 * could select the wrong button for a replacement.
 * Check the selector exclusion after a template override and verify that
 * the nested button retains its data attribute.
 */
describe('ng-mocks-global-replace:owner data attributes', () => {
  it('matches a literal data attribute added by a template override', async () => {
    @Component({
      selector: 'button[edit]:not([disabled])',
      standalone: false,
      template: 'source',
    })
    class EditComponent {}
    @Component({
      selector: 'button[edit]:not([disabled])',
      standalone: false,
      template: 'replacement',
    })
    class ReplacementComponent {
      public replacementComponentLiteralAttribute() {}
    }
    @Component({
      selector: 'edit-page',
      standalone: false,
      template: '<button class="action"></button>',
    })
    class PageComponent {
      public blocked = true;
    }
    @NgModule({
      declarations: [EditComponent, PageComponent],
      exports: [EditComponent, PageComponent],
    })
    class EditModule {}
    @NgModule({
      imports: [EditModule],
      declarations: [ReplacementComponent],
      exports: [PageComponent],
    })
    class EditOwnerModule {}

    const template =
      '<button edit data-bind-disabled="blocked"></button>';
    TestBed.configureTestingModule({ imports: [EditModule] });
    TestBed.overrideTemplate(PageComponent, template);
    expect(ngMocks.formatText(MockRender(PageComponent))).toBe(
      'source',
    );
    TestBed.resetTestingModule();
    await MockBuilder(EditOwnerModule).replace(
      EditComponent,
      ReplacementComponent,
    );
    TestBed.overrideTemplate(PageComponent, template);
    expect(ngMocks.formatText(MockRender(PageComponent))).toBe(
      'replacement',
    );
  });

  it('keeps a literal data attribute separate from a property binding', async () => {
    @Component({
      selector: 'button[disabled]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class EditComponent {}
    @Component({
      selector: 'edit-options',
      ['standalone' as never]: false,
      template:
        '<button data-bind-disabled="blocked">Options</button>',
    })
    class EditOptionsComponent {
      public blocked = true;
    }
    @Component({
      selector: 'button[disabled]',
      ['standalone' as never]: false,
      template: '<edit-options></edit-options>',
    })
    class EditReplacementComponent {
      public editReplacementComponentDisabled() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template: '<button disabled></button>',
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
    class OptionsModule {}
    @NgModule({
      imports: [OptionsModule],
      declarations: [EditReplacementComponent],
      exports: [EditReplacementComponent, EditPageComponent],
    })
    class OptionsOwnerModule {}

    TestBed.configureTestingModule({ imports: [OptionsModule] });
    const control = MockRender(EditOptionsComponent);
    expect(
      ngMocks.find(control, 'button').nativeElement.dataset
        .bindDisabled,
    ).toBe('blocked');
    expect(ngMocks.findInstances(EditComponent)).toEqual([]);
    TestBed.resetTestingModule();
    await MockBuilder(OptionsOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    const fixture = MockRender(EditPageComponent);
    const options = ngMocks.find(fixture, EditOptionsComponent);
    expect(
      ngMocks.find(options, 'button').nativeElement.dataset
        .bindDisabled,
    ).toBe('blocked');
    expect(
      ngMocks.findInstances(fixture, EditReplacementComponent).length,
    ).toBe(1);
  });
});
