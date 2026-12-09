import { NgModule, Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockModule, MockRender, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Pipe({ name: 'entryPoint', standalone: false })
class LeafPipe implements PipeTransform {
  public transform(value: string): string {
    return `real:${value}`;
  }
}

@NgModule({ declarations: [LeafPipe], exports: [LeafPipe] })
class LeafModule {}

@NgModule({ imports: [LeafModule], exports: [LeafModule] })
class CachedModule {}

@NgModule({ imports: [CachedModule], exports: [LeafPipe] })
class ProbeModule {}

@NgModule({ imports: [LeafModule], exports: [LeafModule] })
class SecondModule {}

@NgModule({ imports: [SecondModule], exports: [LeafPipe] })
class SecondProbeModule {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15749
describe('issue-15749:package entries', () => {
  afterEach(() => ngMocks.globalWipe(LeafModule));

  it('re-exports the pipe from a mock created by the CommonJS entry', () => {
    expect(commonJs.MockModule).not.toBe(MockModule);
    ngMocks.globalKeep(LeafModule);
    const cached = commonJs.MockModule(CachedModule);
    expect(MockModule(CachedModule)).toBe(cached);

    // Both entry points selected the same module. Its import supplies the real pipe.
    TestBed.configureTestingModule({
      imports: [MockModule(ProbeModule)],
    });
    const fixture = MockRender("{{ 'value' | entryPoint }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });

  it('re-exports a pipe through a kept module shared with the CommonJS entry', () => {
    ngMocks.globalKeep(LeafModule);
    MockModule(CachedModule);
    expect(commonJs.MockModule(LeafModule)).toBe(LeafModule);

    // The CommonJS parent reuses the ESM entry's unchanged kept module.
    const second = commonJs.MockModule(SecondModule);
    expect(MockModule(SecondModule)).toBe(second);
    TestBed.configureTestingModule({
      imports: [MockModule(SecondProbeModule)],
    });
    const fixture = MockRender("{{ 'value' | entryPoint }}");
    expect(ngMocks.formatText(fixture)).toBe('real:value');
  });
});
