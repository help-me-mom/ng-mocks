import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

/**
 * Markup in an @let string could create a false dependency on the button.
 * The options component must display the example as text and only the
 * page's actual button may instantiate the replacement.
 */
describe('ng-mocks-global-replace:owner let', () => {
  it('treats a button example inside an @let declaration as text', async () => {
    @Component({
      selector: 'button[edit]',
      ['standalone' as never]: false,
      template: 'original',
    })
    class EditComponent {}
    @Component({
      selector: 'edit-options',
      ['standalone' as never]: false,
      template:
        "@let sample = prefix.trim() + '<button edit>Options</button>'; <code>{{ sample }}</code>",
    })
    class EditOptionsComponent {
      public prefix = ' ';
    }
    @Component({
      selector: 'button[edit]',
      ['standalone' as never]: false,
      template: '<edit-options></edit-options>',
    })
    class EditReplacementComponent {
      public editReplacementComponentLetDeclaration() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template:
        '@let action = \'save;exit\'; <button edit [title]="action"></button>',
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
      ngMocks.find(control, 'code').nativeElement.textContent,
    ).toBe('<button edit>Options</button>');
    expect(ngMocks.findInstances(EditComponent)).toEqual([]);
    TestBed.resetTestingModule();
    await MockBuilder(OptionsOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    const fixture = MockRender(EditPageComponent);
    const options = ngMocks.find(fixture, EditOptionsComponent);
    expect(
      ngMocks.find(options, 'code').nativeElement.textContent,
    ).toBe('<button edit>Options</button>');
    expect(
      ngMocks.findInstances(fixture, EditReplacementComponent).length,
    ).toBe(1);
  });
});
