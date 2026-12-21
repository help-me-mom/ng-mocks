import {
  Component,
  EventEmitter,
  Input,
  NgModule,
  Output,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

/**
 * Angular compilers differ in how they interpret data-bind and data-bindon.
 * Compare selector exclusions and two-way bindings with the original page.
 * Check the emitted change or the literal dataset value selected by Angular.
 */
describe('ng-mocks-global-replace:owner data bindings', () => {
  it('uses the compiler interpretation of data attributes in selector exclusions', async () => {
    @Component({
      selector: 'button[edit]:not([disabled])',
      ['standalone' as never]: false,
      template: 'source',
    })
    class EditComponent {}
    @Component({
      selector: 'button[edit]:not([disabled])',
      ['standalone' as never]: false,
      template: 'replacement',
    })
    class ReplacementComponent {
      public replacementComponentDataBind() {}
    }
    @Component({
      selector: 'edit-page',
      ['standalone' as never]: false,
      template: '<button edit data-bind-disabled="blocked"></button>',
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

    TestBed.configureTestingModule({ imports: [EditModule] });
    const control = MockRender(PageComponent);
    const selected = ngMocks.findInstances(
      control,
      EditComponent,
    ).length;
    TestBed.resetTestingModule();
    await MockBuilder(EditOwnerModule).replace(
      EditComponent,
      ReplacementComponent,
    );
    const fixture = MockRender(PageComponent);
    expect(
      ngMocks.findInstances(fixture, ReplacementComponent).length,
    ).toBe(selected);
    expect(
      ngMocks.find(fixture, 'button').nativeElement.disabled,
    ).toBe(!selected);
  });

  it('follows Angular when a two-way binding has the data prefix', async () => {
    @Component({
      selector: 'button[activeChange]',
      ['standalone' as never]: false,
      template: 'source',
    })
    class ToggleComponent {
      @Input() public active = false;
      @Output() public activeChange = new EventEmitter<boolean>();
    }
    @Component({
      selector: 'button[activeChange]',
      ['standalone' as never]: false,
      template: 'replacement',
    })
    class ToggleReplacementComponent {
      @Input() public active = false;
      @Output() public activeChange = new EventEmitter<boolean>();

      public toggleReplacementComponentDataBindOn() {}
    }
    @Component({
      selector: 'toggle-page',
      ['standalone' as never]: false,
      template: '<button data-bindon-active="enabled"></button>',
    })
    class PageComponent {
      public enabled = true;
    }
    @NgModule({
      declarations: [ToggleComponent, PageComponent],
      exports: [ToggleComponent, PageComponent],
    })
    class ToggleModule {}
    @NgModule({
      imports: [ToggleModule],
      declarations: [ToggleReplacementComponent],
      exports: [ToggleReplacementComponent, PageComponent],
    })
    class OwnerModule {}

    TestBed.configureTestingModule({ imports: [ToggleModule] });
    const control = MockRender(PageComponent);
    // Some compilers treat the prefix as a literal data attribute.
    const source = ngMocks.findInstances(control, ToggleComponent);
    TestBed.resetTestingModule();
    await MockBuilder(OwnerModule).replace(
      ToggleComponent,
      ToggleReplacementComponent,
    );
    const fixture = MockRender(PageComponent);
    const replacements = ngMocks.findInstances(
      fixture,
      ToggleReplacementComponent,
    );
    expect(replacements.length).toBe(source.length);
    if (source.length > 0) {
      expect(replacements[0].active).toBe(true);
      replacements[0].activeChange.emit(false);
      expect(fixture.point.componentInstance.enabled).toBe(false);
    } else {
      expect(
        ngMocks.find(fixture, 'button').nativeElement.dataset
          .bindonActive,
      ).toBe('enabled');
    }
  });
});
