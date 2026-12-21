import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

/**
 * A quoted button in an @if condition could look like a use of the replacement.
 * The example must remain text while the real button in the block renders
 * exactly one replacement.
 */
describe('ng-mocks-global-replace:owner conditions', () => {
  it('treats a button example inside a control flow expression as text', async () => {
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
        "@if (example.trim() === '<button edit>Options</button>') { <code>{{ example }}</code> }",
    })
    class EditOptionsComponent {
      public example = '<button edit>Options</button>';
    }
    @Component({
      selector: 'button[edit]',
      ['standalone' as never]: false,
      template: '<edit-options></edit-options>',
    })
    class EditReplacementComponent {
      public editReplacementComponentIfCondition() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template: '@if (true) { <button edit></button> }',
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
