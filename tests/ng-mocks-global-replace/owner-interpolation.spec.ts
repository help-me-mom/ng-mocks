import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'button[edit],button.action',
  ['standalone' as never]: false,
  template: 'original',
})
class EditComponent {}

@Component({
  selector: 'edit-options',
  ['standalone' as never]: false,
  interpolation: ['[[', ']]'],
  template: '<button class="action [[theme]]">Options</button>',
})
class EditOptionsComponent {
  public theme = 'dark';
}

@Component({
  selector: 'button[edit],button.action',
  ['standalone' as never]: false,
  template: '<edit-options></edit-options>',
})
class EditReplacementComponent {
  public editReplacementComponentCustomInterpolation() {}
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
  exports: [EditComponent, EditOptionsComponent, EditPageComponent],
})
class EditModule {}

@NgModule({
  imports: [EditModule],
  declarations: [EditReplacementComponent],
  exports: [EditReplacementComponent, EditPageComponent],
})
class EditOwnerModule {}

/**
 * Ignoring custom interpolation delimiters could turn a bound class
 * into a static selector match and make the replacement render itself.
 * Check View Engine's literal match and Ivy's bound class before and
 * after a TestBed override changes the delimiters.
 */
describe('ng-mocks-global-replace:owner interpolation', () => {
  // View Engine matches the literal class in the original expression.
  if (
    !(EditComponent as typeof EditComponent & { ɵcmp?: object }).ɵcmp
  ) {
    it('matches the literal class before interpolation in View Engine', () => {
      TestBed.configureTestingModule({ imports: [EditModule] });
      expect(
        ngMocks.formatText(MockRender(EditOptionsComponent)),
      ).toBe('original');
    });

    return;
  }

  it('uses the delimiter override when rebuilding an existing template scope', async () => {
    const template =
      '<button class="action {{theme}}">Options</button>';
    TestBed.overrideComponent(EditOptionsComponent, {
      set: { template, interpolation: ['{{', '}}'] },
    });
    TestBed.configureTestingModule({ imports: [EditModule] });
    const control = MockRender(EditOptionsComponent);
    expect(
      ngMocks.formatText(ngMocks.find(control, 'button.dark')),
    ).toBe('Options');
    TestBed.resetTestingModule();

    TestBed.overrideTemplate(EditOptionsComponent, template);
    const builder = MockBuilder(EditOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    builder.build();
    TestBed.overrideComponent(EditOptionsComponent, {
      set: { interpolation: ['{{', '}}'] },
    });
    await builder;
    const fixture = MockRender(EditPageComponent);
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'button.dark')),
    ).toBe('Options');
  });

  it('distinguishes a bound class with custom delimiters from a static class', async () => {
    TestBed.configureTestingModule({ imports: [EditModule] });
    const control = MockRender(EditOptionsComponent);
    expect(
      ngMocks.formatText(ngMocks.find(control, 'button.dark')),
    ).toBe('Options');
    TestBed.resetTestingModule();
    await MockBuilder(EditOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    const fixture = MockRender(EditPageComponent);
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'button.dark')),
    ).toBe('Options');
  });
});
