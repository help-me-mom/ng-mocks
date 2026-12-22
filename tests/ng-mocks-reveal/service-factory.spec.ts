import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, ngMocks } from 'ng-mocks';

class Service {}
let calls = 0;

@Directive({
  selector: '[providerOnly]',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  providers: [
    {
      provide: Service,
      useFactory: () => {
        calls += 1;
        return undefined;
      },
    },
  ],
})
class ProviderDirective {}

/**
 * Looking up a service used to run its factory and discard an undefined result.
 * Only the local registration matters when locating an element or a template.
 */
describe('ng-mocks-reveal:service factory', () => {
  beforeEach(() => {
    calls = 0;
    TestBed.configureTestingModule({
      declarations: [ProviderDirective],
    });
  });

  it('reveals only the element that provides the service without injecting it', () => {
    const fixture = MockRender(
      '<div providerOnly><span></span></div>',
    );
    const div = ngMocks.find(fixture, 'div');

    expect(ngMocks.find(fixture, Service)).toBe(div);
    expect(ngMocks.reveal(fixture, Service, undefined)).toBe(div);
    expect(ngMocks.revealAll(fixture, Service)).toEqual([div]);
    expect(calls).toBe(0);

    expect(div.injector.get(Service, 'missing')).toBeUndefined();
    expect(calls).toBe(1);
  });

  it('finds the providing template without injecting the service', () => {
    const fixture = MockRender(
      '<ng-template></ng-template><ng-template providerOnly #slot></ng-template>',
    );
    const slot = ngMocks.reveal(fixture, '#slot');
    const first = ngMocks.findTemplateRef(
      fixture,
      Service,
      undefined,
    );
    const all = ngMocks.findTemplateRefs(fixture, Service);

    expect(calls).toBe(0);
    expect(first && first.elementRef.nativeElement).toBe(
      slot.nativeNode,
    );
    expect(all.length).toBe(1);
    expect(all[0].elementRef.nativeElement).toBe(slot.nativeNode);
    expect(slot.injector.get(Service, 'missing')).toBeUndefined();
    expect(calls).toBe(1);
  });
});
