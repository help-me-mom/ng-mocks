import { Component, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'button[edit]',
  ['standalone' as never]: false,
  template: 'original',
})
class EditComponent {}

@Component({
  selector: 'edit-options',
  ['standalone' as never]: false,
  template: '<button>Options</button>',
})
class EditOptionsComponent {}

@Component({
  selector: 'button[edit]',
  ['standalone' as never]: false,
  template: '<edit-options></edit-options>',
})
class EditReplacementComponent {
  public editReplacementComponentTemplateOverride() {}
}

@Component({
  selector: 'edit-page',
  ['standalone' as never]: false,
  template: '<button>Page</button>',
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
 * A template or selector override can change which views need a replacement
 * after MockBuilder has already selected their dependencies.
 * Check additions and removals through nested imports and re-exports,
 * reuse of built metadata and restoration of the original scope on reset.
 */
describe('ng-mocks-global-replace:owner template overrides', () => {
  it('updates the containing view when a child starts using the replacement', async () => {
    @Component({
      selector: 'edit-section',
      ['standalone' as never]: false,
      template: '<edit-page></edit-page>',
    })
    class EditSectionComponent {}
    @NgModule({
      imports: [EditModule],
      declarations: [EditReplacementComponent, EditSectionComponent],
      exports: [EditReplacementComponent, EditSectionComponent],
    })
    class EditSectionModule {}

    await MockBuilder(EditSectionModule)
      .replace(EditComponent, EditReplacementComponent)
      .beforeCompileComponents(testBed => {
        testBed.overrideTemplate(
          EditPageComponent,
          '<button edit></button>',
        );
      });
    expect(
      ngMocks.formatText(MockRender('<edit-section></edit-section>')),
    ).toBe('Options');
  });

  it('activates a nested feature before Angular creates the first component', () => {
    @NgModule({
      imports: [EditOwnerModule],
      exports: [EditOwnerModule],
    })
    class FirstEditFeatureModule {}
    ngMocks.globalReplace(EditComponent, EditReplacementComponent);
    ngMocks.globalKeep(EditOwnerModule);
    try {
      const feature = MockModule(FirstEditFeatureModule);
      @NgModule({ imports: [feature], exports: [feature] })
      class FirstEditTestingModule {}
      TestBed.configureTestingModule(
        MockBuilder(FirstEditTestingModule).build(),
      );
      TestBed.overrideTemplate(
        EditPageComponent,
        '<button edit></button>',
      );
      const fixture = TestBed.createComponent(EditPageComponent);
      fixture.detectChanges();
      expect(ngMocks.formatText(fixture)).toBe('Options');
    } finally {
      ngMocks.globalWipe(EditOwnerModule);
      ngMocks.globalWipe(EditComponent);
    }
  });

  it('updates a mocked feature imported by a module kept with MockBuilder', () => {
    @NgModule({
      imports: [EditOwnerModule],
      exports: [EditOwnerModule],
    })
    class KeptEditFeatureModule {}
    ngMocks.globalReplace(EditComponent, EditReplacementComponent);
    ngMocks.globalKeep(EditOwnerModule);
    try {
      const feature = MockModule(KeptEditFeatureModule);
      @NgModule({ imports: [feature], exports: [feature] })
      class KeptEditTestingModule {}
      TestBed.configureTestingModule(
        MockBuilder(KeptEditTestingModule).build(),
      );
      TestBed.overrideTemplate(
        EditPageComponent,
        '<button edit></button>',
      );
      expect(
        ngMocks.formatText(MockRender('<edit-page></edit-page>')),
      ).toBe('Options');
    } finally {
      ngMocks.globalWipe(EditOwnerModule);
      ngMocks.globalWipe(EditComponent);
    }
  });

  it('updates a mocked feature imported by a shared testing module', () => {
    @NgModule({
      imports: [EditOwnerModule],
      exports: [EditOwnerModule],
    })
    class SharedEditFeatureModule {}
    ngMocks.globalReplace(EditComponent, EditReplacementComponent);
    ngMocks.globalKeep(EditOwnerModule);
    try {
      const feature = MockModule(SharedEditFeatureModule);
      @NgModule({ imports: [feature], exports: [feature] })
      class SharedEditTestingModule {}
      TestBed.configureTestingModule({
        imports: [SharedEditTestingModule],
      });
      TestBed.overrideTemplate(
        EditPageComponent,
        '<button edit></button>',
      );
      expect(
        ngMocks.formatText(MockRender('<edit-page></edit-page>')),
      ).toBe('Options');
    } finally {
      ngMocks.globalWipe(EditOwnerModule);
      ngMocks.globalWipe(EditComponent);
    }
  });

  it('uses the original page when the same module is configured after reset', () => {
    @Component({
      selector: 'detail-page',
      ['standalone' as never]: false,
      template: '<button edit></button>',
    })
    class DetailPageComponent {}
    @NgModule({
      declarations: [
        EditComponent,
        EditOptionsComponent,
        DetailPageComponent,
      ],
      exports: [
        EditComponent,
        EditOptionsComponent,
        DetailPageComponent,
      ],
    })
    class DetailPageModule {}
    @NgModule({
      imports: [DetailPageModule],
      declarations: [EditReplacementComponent],
      exports: [EditReplacementComponent, DetailPageComponent],
    })
    class DetailPageOwnerModule {}

    TestBed.overrideTemplate(
      DetailPageComponent,
      '<button>Temporary</button>',
    );
    const metadata = MockBuilder(DetailPageOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    expect(
      ngMocks.formatText(MockRender('<detail-page></detail-page>')),
    ).toBe('Temporary');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(metadata);
    expect(
      ngMocks.formatText(MockRender('<detail-page></detail-page>')),
    ).toBe('Options');
  });

  it('uses the late replacement through a globally kept import of a mocked module', () => {
    @NgModule({
      imports: [EditOwnerModule],
      exports: [EditOwnerModule],
    })
    class EditFeatureModule {}
    ngMocks.globalReplace(EditComponent, EditReplacementComponent);
    ngMocks.globalKeep(EditOwnerModule);
    try {
      TestBed.configureTestingModule({
        imports: [MockModule(EditFeatureModule)],
      });
      TestBed.overrideTemplate(
        EditPageComponent,
        '<button edit></button>',
      );
      expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
        'Options',
      );
    } finally {
      ngMocks.globalWipe(EditOwnerModule);
      ngMocks.globalWipe(EditComponent);
    }
  });

  it('uses the replacement in a template set before compilation', async () => {
    await MockBuilder(EditOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .beforeCompileComponents(testBed => {
        testBed.overrideTemplate(
          EditPageComponent,
          '<button edit></button>',
        );
      });
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Options',
    );
  });

  it('uses a replacement after configuration and restores the original scope on reset', () => {
    const metadata = MockBuilder(EditOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Options',
    );

    TestBed.resetTestingModule();
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Page',
    );
  });

  it('uses a replacement when the override follows build but precedes configuration', () => {
    const metadata = MockBuilder(EditOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .build();
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Options',
    );
  });

  it('updates a direct re-export when a page no longer needs the replacement', () => {
    @NgModule({
      imports: [EditModule],
      exports: [EditPageComponent, EditOptionsComponent],
    })
    class EditPagesModule {}
    @NgModule({
      imports: [EditPagesModule],
      declarations: [EditReplacementComponent],
      exports: [EditReplacementComponent],
    })
    class EditPagesOwnerModule {}

    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    const metadata = MockBuilder(EditPagesOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button>Updated</button>',
    );
    TestBed.overrideTemplate(
      EditReplacementComponent,
      '<edit-page></edit-page>',
    );
    expect(
      ngMocks.formatText(MockRender('<button edit></button>')),
    ).toBe('Updated');
  });

  it('lets the declared replacement render an exported page after its initial dependency is removed', () => {
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    const metadata = MockBuilder(EditOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button>Updated</button>',
    );
    TestBed.overrideTemplate(
      EditReplacementComponent,
      '<edit-page></edit-page>',
    );
    expect(
      ngMocks.formatText(MockRender('<button edit></button>')),
    ).toBe('Updated');
  });

  it('lets the replacement use a page that no longer needs it after configuration', () => {
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    const metadata = MockBuilder(EditOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button>Updated</button>',
    );
    TestBed.overrideTemplate(
      EditReplacementComponent,
      '<edit-page></edit-page>',
    );
    expect(
      ngMocks.formatText(MockRender(EditReplacementComponent)),
    ).toBe('Updated');
  });

  it('uses the last template when the replacement needs the page again', () => {
    const metadata = MockBuilder(EditOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button>Updated</button>',
    );
    TestBed.overrideTemplate(
      EditReplacementComponent,
      '<edit-page></edit-page>',
    );
    expect(
      ngMocks.formatText(MockRender(EditReplacementComponent)),
    ).toBe('Updated');
  });

  it('uses a replacement selected by a late selector override', () => {
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button write></button>',
    );
    const metadata = MockBuilder(EditOwnerModule)
      .replace(EditComponent, EditReplacementComponent)
      .build();
    TestBed.configureTestingModule(metadata);
    TestBed.overrideComponent(EditReplacementComponent, {
      set: { selector: 'button[write]' },
    });
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Options',
    );
  });

  it('uses the overridden page when selecting its template dependencies', async () => {
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    await MockBuilder(EditOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Options',
    );
  });

  it('updates the dependencies when a cached page gains the replacement', async () => {
    const builder = MockBuilder(EditOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    builder.build();
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    await builder;
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Options',
    );
  });

  it('uses the replacement selector from the active TestBed configuration', async () => {
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button write></button>',
    );
    const builder = MockBuilder(EditOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    builder.build();
    TestBed.overrideComponent(EditReplacementComponent, {
      set: { selector: 'button[write]' },
    });
    await builder;
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Options',
    );
  });

  it('restores the original template after a reset', async () => {
    const builder = MockBuilder(EditOwnerModule).replace(
      EditComponent,
      EditReplacementComponent,
    );
    TestBed.overrideTemplate(
      EditPageComponent,
      '<button edit></button>',
    );
    await builder;
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Options',
    );

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.formatText(MockRender(EditPageComponent))).toBe(
      'Page',
    );
  });
});
