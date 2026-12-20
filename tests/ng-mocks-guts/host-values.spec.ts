import {
  Component,
  Directive,
  InjectionToken,
  Input,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getMockedNgDefOf,
  isMockOf,
  MockComponent,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({ standalone: true })
class EditDirective {
  @Input() public mode?: string;
}

@Directive({
  standalone: true,
  hostDirectives: [EditDirective],
})
class EditorDirective {
  @Input() public editMode?: string;
}

const OPTIONS = new InjectionToken<{ editor: typeof EditDirective }>(
  'options',
);
const settings = { editor: EditDirective };

@NgModule({ providers: [{ provide: OPTIONS, useValue: settings }] })
class SettingsModule {}

@Component({
  selector: 'edit-page',
  standalone: true,
  template: '',
  imports: [SettingsModule],
  hostDirectives: [EditDirective],
})
class PageComponent {}

/**
 * An imported settings value could still point to the original host directive after mocking.
 * The tests compare the reference with the rendered directive, including a nested host directive
 * with an exposed input. Keeping the directive after reset must restore the original reference.
 */
describe('ng-mocks-guts:host directive values', () => {
  beforeEach(() => ngMocks.globalKeep(OPTIONS));

  afterEach(() => {
    ngMocks.globalWipe(OPTIONS);
    ngMocks.globalWipe(EditDirective);
  });

  it('uses the rendered host directive for a reference in an earlier imported value', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(PageComponent)],
    });
    const fixture = MockRender('<edit-page></edit-page>');
    const editor = ngMocks.get(
      ngMocks.find(fixture, 'edit-page'),
      EditDirective,
    );
    expect(isMockOf(editor, EditDirective, 'd')).toBe(true);
    expect(ngMocks.get(OPTIONS).editor).toBe(
      getMockedNgDefOf(EditDirective, 'd'),
    );
    expect(settings.editor).toBe(EditDirective);
  });

  it('follows a host directive through an exposed input on another directive', () => {
    @Component({
      selector: 'editor-page',
      standalone: true,
      template: '',
      imports: [SettingsModule],
      hostDirectives: [
        { directive: EditorDirective, inputs: ['editMode'] },
      ],
    })
    class EditorPageComponent {}

    TestBed.configureTestingModule({
      imports: [EditorPageComponent],
    });
    const native = MockRender(
      '<editor-page editMode="inline"></editor-page>',
    );
    expect(
      ngMocks.get(
        ngMocks.find(native, 'editor-page'),
        EditorDirective,
      ).editMode,
    ).toBe('inline');
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      imports: [MockComponent(EditorPageComponent)],
    });
    const fixture = MockRender(
      '<editor-page editMode="inline"></editor-page>',
    );
    const editor = ngMocks.get(
      ngMocks.find(fixture, 'editor-page'),
      EditDirective,
    );
    expect(
      ngMocks.get(
        ngMocks.find(fixture, 'editor-page'),
        EditorDirective,
      ).editMode,
    ).toBe('inline');
    expect(isMockOf(editor, EditDirective, 'd')).toBe(true);
    expect(ngMocks.get(OPTIONS).editor).toBe(
      getMockedNgDefOf(EditDirective, 'd'),
    );
  });

  it('keeps the original value when keeping the host directive after reset', () => {
    TestBed.configureTestingModule({
      imports: [MockComponent(PageComponent)],
    });
    MockRender('<edit-page></edit-page>');
    TestBed.resetTestingModule();

    ngMocks.globalKeep(EditDirective);
    TestBed.configureTestingModule({
      imports: [MockComponent(PageComponent)],
    });
    const fixture = MockRender('<edit-page></edit-page>');
    const editor = ngMocks.get(
      ngMocks.find(fixture, 'edit-page'),
      EditDirective,
    );
    expect(editor instanceof EditDirective).toBe(true);
    expect(isMockOf(editor, EditDirective, 'd')).toBe(false);
    expect(ngMocks.get(OPTIONS).editor).toBe(EditDirective);
  });
});
