import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockRenderFactory, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

@Pipe({ name: 'originalName', standalone: false })
class TargetPipe implements PipeTransform {
  public transform(value: string): string {
    return `pipe:${value}`;
  }
}

describe('package entries:pipe overrides', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ declarations: [TargetPipe] });
  });

  it('resolves an ESM rename when the CommonJS factory installs', () => {
    expect(commonJs.MockRenderFactory).not.toBe(MockRenderFactory);
    const render = commonJs.MockRenderFactory(
      TargetPipe,
      ['$implicit'],
      {
        configureTestBed: false,
      },
    );
    TestBed.overridePipe(TargetPipe, { set: { name: 'renamed' } });

    expect(ngMocks.formatText(render({ $implicit: 'first' }))).toBe(
      'pipe:first',
    );
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ declarations: [TargetPipe] });
    expect(
      ngMocks.formatText(render({ $implicit: 'restored' })),
    ).toBe('pipe:restored');
  });

  it('updates an installed CommonJS wrapper before ESM TestBed compiles it', async () => {
    const render = commonJs.MockRenderFactory(TargetPipe, [
      '$implicit',
    ]);
    render.configureTestBed();
    const original = render.declaration;

    TestBed.overridePipe(TargetPipe, { set: { name: 'renamed' } });
    await TestBed.compileComponents();

    expect(ngMocks.formatText(render({ $implicit: 'changed' }))).toBe(
      'pipe:changed',
    );
    expect(render.declaration).toBe(original);
  });
});
