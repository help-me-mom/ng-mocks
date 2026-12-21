import {
  Component,
  Directive,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Pipe({ name: 'label', ['standalone' as never]: false })
class TargetPipe implements PipeTransform {
  public transform(value: string) {
    return 'original ' + value;
  }
}

@Pipe({ name: 'label', ['standalone' as never]: false })
class FakePipe implements PipeTransform {
  public transform(value: string) {
    return 'replacement ' + value;
  }
}

@Directive({ selector: '[infoHint]', ['standalone' as never]: false })
class HintDirective {}

@Directive({ selector: '[infoHint]', ['standalone' as never]: false })
class ReplacementHintDirective {}

@Component({
  selector: 'info-row',
  ['standalone' as never]: false,
  template: 'original',
})
class InfoRowComponent {}

@Component({
  selector: 'info-row',
  ['standalone' as never]: false,
  template: '<span infoHint>{{ "row" | label }}</span>',
})
class ReplacementRowComponent {}

@Component({
  selector: 'info-caption',
  ['standalone' as never]: false,
  template: '{{ "caption" | label }}',
})
class CaptionComponent {}

@Component({
  selector: 'info-header',
  ['standalone' as never]: false,
  template: '<span infoHint>header</span>',
})
class HeaderComponent {}

@NgModule({
  declarations: [
    InfoRowComponent,
    TargetPipe,
    HintDirective,
    CaptionComponent,
    HeaderComponent,
  ],
  exports: [
    InfoRowComponent,
    TargetPipe,
    HintDirective,
    CaptionComponent,
    HeaderComponent,
  ],
})
class SourceModule {}

@NgModule({
  imports: [SourceModule],
  declarations: [
    ReplacementRowComponent,
    FakePipe,
    ReplacementHintDirective,
  ],
  exports: [
    ReplacementRowComponent,
    CaptionComponent,
    HeaderComponent,
  ],
})
class OwnerModule {}

/**
 * A replacement row shares its pipe and directive with other templates.
 * The caption and header must resolve their replacements without a row.
 * The replacement row must also use both dependencies together.
 */
describe('ng-mocks-global-replace:owner peers', () => {
  it('uses the original pipe and directive in the source module', () => {
    TestBed.configureTestingModule({ imports: [SourceModule] });
    const fixture = MockRender(
      '<info-caption></info-caption><info-header></info-header>',
    );
    expect(
      ngMocks.formatText(ngMocks.find(fixture, 'info-caption')),
    ).toBe('original caption');
    expect(
      ngMocks.findInstance(fixture, HintDirective) instanceof
        HintDirective,
    ).toBe(true);
  });

  it('keeps the replacement pipe available to a caption without a row', async () => {
    await MockBuilder(OwnerModule)
      .replace(InfoRowComponent, ReplacementRowComponent)
      .replace(TargetPipe, FakePipe)
      .replace(HintDirective, ReplacementHintDirective);
    expect(ngMocks.formatText(MockRender(CaptionComponent))).toBe(
      'replacement caption',
    );
  });

  it('keeps the replacement directive available to a header without a row', async () => {
    await MockBuilder(OwnerModule)
      .replace(InfoRowComponent, ReplacementRowComponent)
      .replace(TargetPipe, FakePipe)
      .replace(HintDirective, ReplacementHintDirective);
    const fixture = MockRender(HeaderComponent);
    expect(
      ngMocks.findInstance(
        fixture,
        ReplacementHintDirective,
      ) instanceof ReplacementHintDirective,
    ).toBe(true);
    expect(
      ngMocks.findInstance(fixture, HintDirective, undefined),
    ).toBeUndefined();
  });

  it('keeps both dependencies in the replacement row template', async () => {
    await MockBuilder(OwnerModule)
      .replace(InfoRowComponent, ReplacementRowComponent)
      .replace(TargetPipe, FakePipe)
      .replace(HintDirective, ReplacementHintDirective);
    const fixture = MockRender('<info-row></info-row>');
    expect(ngMocks.formatText(fixture)).toBe('replacement row');
    expect(
      ngMocks.findInstance(
        fixture,
        ReplacementHintDirective,
      ) instanceof ReplacementHintDirective,
    ).toBe(true);
  });
});
