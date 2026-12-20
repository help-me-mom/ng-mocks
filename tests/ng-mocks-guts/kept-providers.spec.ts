import { forwardRef, InjectionToken, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const LABEL = new InjectionToken<string>('label');
const ORDER = new InjectionToken<string[]>('order');

class Service {}

const MULTI = new InjectionToken<Service[]>('multi');
const shared = {
  provide: forwardRef(() => MULTI),
  useClass: Service,
  multi: true,
};

@NgModule({ providers: [shared] })
class TargetModule {}

/**
 * Merging kept providers could collapse repeated registrations or change which provider wins.
 * The tests compare shared and distinct multi providers with Angular and repeat single providers
 * around overrides. They also check bare class fallbacks and deferred provider keys.
 */
describe('ng-mocks-guts:kept providers', () => {
  it('shares a kept forwarded recipe with an unpacked module as Angular does', () => {
    TestBed.configureTestingModule({
      imports: [TargetModule],
      providers: [shared],
    });
    const native = ngMocks.get(MULTI);
    expect(native.length).toBe(2);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(
      ngMocks.guts([MULTI, shared], TargetModule),
    );
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0] === values[1]).toBe(native[0] === native[1]);
  });

  it('keeps distinct class recipes separate when they share a forwarded key', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([MULTI, { ...shared }], TargetModule),
    );
    const values = ngMocks.get(MULTI);
    expect(values.length).toBe(2);
    expect(values[0]).not.toBe(values[1]);
  });

  it('keeps every occurrence of a multi recipe in order', () => {
    const first = { provide: ORDER, useValue: 'first', multi: true };
    const middle = {
      provide: ORDER,
      useValue: 'middle',
      multi: true,
    };
    const providers = [first, middle, first];
    TestBed.configureTestingModule({ providers });
    const expected = ngMocks.get(ORDER);
    expect(expected).toEqual(['first', 'middle', 'first']);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule(ngMocks.guts(providers));
    expect(ngMocks.get(ORDER)).toEqual(expected);
  });

  it('applies a repeated single recipe after an intervening override', () => {
    const first = { provide: LABEL, useValue: 'first' };
    TestBed.configureTestingModule(
      ngMocks.guts([
        first,
        { provide: LABEL, useValue: 'middle' },
        first,
      ]),
    );
    expect(ngMocks.get(LABEL)).toBe('first');
  });

  it('applies the last bare class after a kept value provider', () => {
    TestBed.configureTestingModule(
      ngMocks.guts([
        Service,
        { provide: Service, useValue: 'middle' },
        Service,
      ]),
    );
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('applies the last class after a forwarded recipe without reading its key', () => {
    let reads = 0;
    const recipe = {
      get provide() {
        reads += 1;
        return forwardRef(() => Service);
      },
      useValue: 'middle',
    };
    const metadata = ngMocks.guts([Service, recipe, Service]);
    expect(reads).toBe(0);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(Service) instanceof Service).toBe(true);
  });

  it('leaves repeated bare classes as fallbacks for an imported service', () => {
    const supplied = new Service();
    @NgModule({
      providers: [{ provide: Service, useValue: supplied }],
    })
    class OwnerModule {}

    const metadata = ngMocks.guts([Service, OwnerModule, Service]);
    expect(metadata.providers).toEqual([]);
    TestBed.configureTestingModule(metadata);
    expect(ngMocks.get(Service)).toBe(supplied);
  });
});
