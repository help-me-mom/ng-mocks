import { Directive } from '@angular/core';

import {
  getMockedNgDefOf,
  isMockedNgDefOf,
  MockBuilder,
  MockDirective,
} from 'ng-mocks';

@Directive({
  selector: '[source]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class SourceDirective {}

@Directive({
  selector: '[source]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class ReplacementDirective {}

describe('getMockedNgDefOf:replacement', () => {
  it('rejects a real replacement with and without a declaration kind', async () => {
    await MockBuilder().replace(
      SourceDirective,
      ReplacementDirective,
    );

    expect(
      isMockedNgDefOf(ReplacementDirective, SourceDirective),
    ).toBe(false);
    const error = new Error(
      `There is no mock for ${SourceDirective.name}`,
    );
    expect(() => getMockedNgDefOf(SourceDirective, 'd')).toThrow(
      error,
    );
    expect(() => getMockedNgDefOf(SourceDirective)).toThrow(error);
  });

  it('returns a replacement that is a mock of the source', async () => {
    const mock = MockDirective(SourceDirective);
    await MockBuilder().replace(SourceDirective, mock);

    expect(getMockedNgDefOf(SourceDirective)).toBe(mock);
    expect(getMockedNgDefOf(SourceDirective, 'd')).toBe(mock);
  });
});
