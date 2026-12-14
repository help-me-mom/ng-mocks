import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import { MockRenderFactory, ngMocks } from 'ng-mocks';

const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

describe('package entries:zoneless inputs', () => {
  // The Jest setup loads Zone.js, so explicit zoneless setup emits NG0914.
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
  });

  it('uses one setter to schedule changes in both entries', async () => {
    const esm = MockRenderFactory('{{ value }}', ['value']);
    const cjs = commonJs.MockRenderFactory('{{ value }}', ['value']);
    const params = { value: 'initial' };
    const first = esm(params);
    const setter = Object.getOwnPropertyDescriptor(
      params,
      'value',
    )?.set;
    const second = cjs(params);
    expect(
      Object.getOwnPropertyDescriptor(params, 'value')?.set,
    ).toBe(setter);

    params.value = 'updated';
    await second.whenStable();
    expect(ngMocks.formatText(first)).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
  });

  it('subscribes to a setter sealed after the first render', async () => {
    const esm = MockRenderFactory('{{ value }}', ['value']);
    const cjs = commonJs.MockRenderFactory('{{ value }}', ['value']);
    const params = { value: 'initial' };
    const first = esm(params);
    await first.whenStable();
    first.destroy();

    // The existing setter still accepts writes, but it cannot be replaced.
    Object.seal(params);
    const second = cjs(params);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('initial');

    params.value = 'updated';
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('updated');
  });
});
