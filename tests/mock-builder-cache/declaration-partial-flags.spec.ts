import {
  Component,
  Directive,
  Injectable,
  Input,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'export-toolbar',
  ['standalone' as never]: false,
  template: '',
})
class Toolbar {
  @Input() public export = false;
  @Input() public label = '';

  public download() {
    return 'original';
  }
}

@Injectable()
class ExportService {
  public download() {
    return 'original';
  }
}

@Directive({
  selector: '[exportFile]',
  ['standalone' as never]: false,
})
class ExportFile extends ExportService {
  @Input() public export = false;
}

@Component({
  selector: 'export-host',
  ['standalone' as never]: false,
  template: '<button exportFile></button>',
})
class ExportHost {}

/**
 * A partial mock can use a builder flag name as an input.
 * Its other members identify a stub. A flag supplied alone still configures the builder.
 */
describe('MockBuilder:declaration partials with flag names', () => {
  it('keeps the input and the method on a rendered component', async () => {
    const download = () => 'file';
    await MockBuilder().mock(Toolbar, { export: true, download });

    const fixture = MockRender('<export-toolbar></export-toolbar>');
    const toolbar = ngMocks.findInstance(fixture, Toolbar);
    expect(toolbar.export).toBe(true);
    expect(toolbar.download).toBe(download);
  });

  it('keeps the inherited method on a directive that extends a service', async () => {
    const download = () => 'file';
    await MockBuilder(ExportHost).mock(ExportFile, {
      export: true,
      download,
    });

    const injected = ngMocks.get(ExportFile);
    expect(injected.export).toBe(true);
    expect(injected.download).toBe(download);
    const fixture = TestBed.createComponent(ExportHost);
    fixture.detectChanges();
    const directive = ngMocks.findInstance(fixture, ExportFile);
    expect(directive.export).toBe(true);
    expect(directive.download).toBe(download);
  });

  it('keeps a method from the prototype of a partial stub', async () => {
    class ToolbarStub {
      public export = true;

      public download() {
        return 'file';
      }
    }
    const stub = new ToolbarStub();
    await MockBuilder().mock(Toolbar, stub);

    const fixture = MockRender('<export-toolbar></export-toolbar>');
    const toolbar = ngMocks.findInstance(fixture, Toolbar);
    expect(toolbar.export).toBe(true);
    expect(toolbar.download()).toBe('file');
  });

  it('keeps the input fields of a class-based stub', async () => {
    class ToolbarStub {
      public export = true;
      public label = 'Save';
    }
    await MockBuilder().mock(Toolbar, new ToolbarStub());

    const fixture = MockRender('<export-toolbar></export-toolbar>');
    const toolbar = ngMocks.findInstance(fixture, Toolbar);
    expect(toolbar.export).toBe(true);
    expect(toolbar.label).toBe('Save');
  });

  it('keeps a lazy input alongside another field on a plain partial', async () => {
    let enabled = false;
    let reads = 0;
    await MockBuilder().mock(Toolbar, {
      label: 'Save',
      get export() {
        reads += 1;
        return enabled;
      },
    });
    expect(reads).toBe(0);
    const fixture = MockRender('<export-toolbar></export-toolbar>');
    const toolbar = ngMocks.findInstance(fixture, Toolbar);
    expect(toolbar.label).toBe('Save');
    expect(toolbar.export).toBe(false);
    enabled = true;
    expect(toolbar.export).toBe(true);
  });

  it('keeps the backing field of a configuration getter separate from a stub', () => {
    class Options {
      public enabled = true;

      public get dependency() {
        return this.enabled;
      }
    }
    const metadata = MockBuilder()
      .mock(Toolbar, new Options())
      .build();
    expect(metadata.declarations).toEqual([]);
  });

  it('uses a lone flag as a configuration option', () => {
    const metadata = MockBuilder()
      .mock(Toolbar, { dependency: true })
      .build();
    expect(metadata.declarations).toEqual([]);
  });
});
