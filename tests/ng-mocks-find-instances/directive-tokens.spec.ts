import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

@Directive({ selector: '[target]', ['standalone' as never]: false })
class TargetDirective {}

/**
 * Each access to providerTokens can rebuild Angular's token list.
 * Check that a local directive lookup returns the injected instance and
 * reads the list only once for that node.
 */
describe('ng-mocks-find-instances:directive tokens', () => {
  it('reads the provider list once when checking a local directive', () => {
    TestBed.configureTestingModule({
      declarations: [TargetDirective],
    });
    MockRender('<div target></div>');
    const node = ngMocks.find('div');
    const directive = node.injector.get(TargetDirective);
    const tokens = node.providerTokens;
    let reads = 0;
    // Angular builds a token list on each read. Count the reads for this node alone.
    Object.defineProperty(node, 'providerTokens', {
      configurable: true,
      get: () => {
        reads += 1;
        return tokens;
      },
    });

    const instances = ngMocks.findInstances(node, TargetDirective);
    expect(instances.length).toBe(1);
    expect(instances[0]).toBe(directive);
    expect(reads).toBe(1);
  });
});
