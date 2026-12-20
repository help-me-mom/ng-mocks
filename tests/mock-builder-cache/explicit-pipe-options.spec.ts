import { Injectable, Pipe, PipeTransform } from '@angular/core';

import { MockBuilder } from 'ng-mocks';

@Injectable()
class Service {}

@Pipe({ name: 'label', ['standalone' as never]: false })
class LabelPipe extends Service implements PipeTransform {
  public transform(value: string) {
    return value;
  }
}

class Options {
  public get dependency() {
    return true;
  }
}

/**
 * A pipe that extends an injectable could appear in declarations despite dependency being true.
 * Check the flag as a plain option and as an inherited getter in the third mock argument.
 */
describe('MockBuilder:injectable pipe options', () => {
  it('omits a dependency when the flag is a data property', () => {
    const metadata = MockBuilder()
      .mock(LabelPipe, { dependency: true })
      .build();
    expect(metadata.declarations).toEqual([]);
  });

  it('omits a dependency when the flag is an inherited getter in the third argument', () => {
    const metadata = MockBuilder()
      .mock(LabelPipe, {}, new Options())
      .build();
    expect(metadata.declarations).toEqual([]);
  });
});
