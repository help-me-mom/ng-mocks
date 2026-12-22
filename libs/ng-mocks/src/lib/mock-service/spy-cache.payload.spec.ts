import { TestBed } from '@angular/core/testing';

import { MockBuilder } from '../mock-builder/mock-builder';
import { ngMocks } from '../mock-helper/mock-helper';
import { MockInstance } from '../mock-instance/mock-instance';

import { getSpyCache } from './spy-cache';

class FileService {
  public bytes = new Uint8Array();

  public read(): string {
    return 'real';
  }
}

/**
 * A binary payload can have millions of indexed properties. A returned service
 * cannot show whether spy discovery enumerated them when the injector cached it.
 */
describe('spy-cache:binary payload', () => {
  ngMocks.faster();
  MockInstance.scope();

  it('tracks the service method without enumerating the bytes on injection or reuse', async () => {
    const bytes = new Uint8Array([1, 2, 3]);
    MockInstance(FileService, 'bytes', bytes);
    const builder = MockBuilder().mock(FileService);
    await builder;

    const names = Object.getOwnPropertyNames;
    let reads = 0;
    spyOn(Object, 'getOwnPropertyNames').and.callFake(value => {
      if (value === bytes) {
        reads += 1;
      }
      return names(value);
    });

    const service = ngMocks.get(FileService);
    expect(service.bytes === bytes).toBe(true);
    expect(service.read()).toBeUndefined();
    expect(getSpyCache()?.matches(() => () => 'different')).toBe(
      false,
    );

    TestBed.resetTestingModule();
    await builder;
    expect(ngMocks.get(FileService) === service).toBe(true);
    expect(reads).toBe(0);
  });
});
