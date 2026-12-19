import { Injectable } from '@angular/core';

import { MockBuilder, ngMocks } from 'ng-mocks';

@Injectable()
class TargetService {
  public value = 'real';
}

class Options {
  public get precise() {
    return true;
  }
}

describe('MockBuilder:precise options', () => {
  it('preserves the supplied instance with a class getter', async () => {
    const service = { value: 'custom' };
    await MockBuilder().mock(TargetService, service, new Options());

    expect(ngMocks.get(TargetService)).toBe(service);
  });
});
