import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockDirective,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Directive({
  selector: '[showOptions]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

const template = '<div *showOptions>visible</div>';

describe('MockBuilder:render defaults', () => {
  afterEach(() => {
    ngMocks.defaultConfig(TargetDirective);
    ngMocks.reset();
  });

  it('masks the default with an explicit undefined after an omitted option', async () => {
    ngMocks.defaultConfig(TargetDirective, { render: true });
    MockBuilder().mock(TargetDirective, {}).build();
    await MockBuilder().mock(TargetDirective, { render: undefined });

    expect(ngMocks.formatText(MockRender(template))).toBe('');
  });

  it('masks a default registered between builds', async () => {
    MockBuilder().mock(TargetDirective, {}).build();
    ngMocks.defaultConfig(TargetDirective, { render: true });
    await MockBuilder().mock(TargetDirective, { render: undefined });

    expect(ngMocks.formatText(MockRender(template))).toBe('');
  });

  it('restores the default after an explicit undefined', async () => {
    ngMocks.defaultConfig(TargetDirective, { render: true });
    MockBuilder()
      .mock(TargetDirective, { render: undefined })
      .build();
    await MockBuilder().mock(TargetDirective, {});

    expect(ngMocks.formatText(MockRender(template))).toBe('visible');
  });

  it('reads an inherited render default registered after creating a directive', () => {
    class Options {
      public get render() {
        return true;
      }
    }
    const retained = MockDirective(TargetDirective);
    ngMocks.defaultConfig(TargetDirective, new Options());
    TestBed.configureTestingModule({ declarations: [retained] });

    expect(ngMocks.formatText(MockRender(template))).toBe('visible');
  });
});
