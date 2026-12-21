import { Component, Injectable, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, ngMocks } from 'ng-mocks';

@Injectable()
class Service {
  public read() {
    return 'real';
  }
}

@Component({ standalone: true, template: '', providers: [Service] })
class Page {}

@Component({
  standalone: true,
  template: '',
  viewProviders: [Service],
})
class Editor {}

/**
 * Mocking a standalone component's local provider could hide a separate root factory.
 * The tests distinguish component and view mocks from root instances and later root overrides.
 * They also check that copied imports retain the mock and a plain import after reset does not.
 */
describe('ng-mocks-guts:standalone service', () => {
  it('uses the local value recipe without adding an empty root provider', () => {
    const label = new InjectionToken<string>('label', {
      providedIn: 'root',
      factory: () => 'root',
    });
    @Component({
      standalone: true,
      template: '',
      providers: [{ provide: label, useValue: 'local' }],
    })
    class Host {}

    TestBed.configureTestingModule(ngMocks.guts(Host, label));
    const local =
      TestBed.createComponent(Host).debugElement.injector.get(label);
    expect(local).toBe('');
    expect(TestBed.inject(label)).toBe('root');
  });

  it('keeps a later root override separate from the requested local mock', () => {
    @Injectable({ providedIn: 'root' })
    class RootService {
      public read() {
        return 'real';
      }
    }
    @Component({
      standalone: true,
      template: '',
      providers: [RootService],
    })
    class Host {}

    const metadata = ngMocks.guts(Host, RootService);
    const supplied = new RootService();
    TestBed.configureTestingModule({
      ...metadata,
      providers: [
        ...metadata.providers!,
        { provide: RootService, useValue: supplied },
      ],
    });
    expect(ngMocks.get(RootService)).toBe(supplied);
    const local =
      TestBed.createComponent(Host).debugElement.injector.get(
        RootService,
      );
    expect(isMockOf(local, RootService)).toBe(true);
    expect(local.read()).toBeUndefined();
  });

  it('mocks an explicit service independently on the component and the root', () => {
    TestBed.configureTestingModule(ngMocks.guts(Page, Service));
    const root = ngMocks.get(Service);
    const local =
      TestBed.createComponent(Page).debugElement.injector.get(
        Service,
      );
    expect(isMockOf(root, Service)).toBe(true);
    expect(isMockOf(local, Service)).toBe(true);
    expect(local).not.toBe(root);
    expect(local.read()).toBeUndefined();
  });

  it('keeps the local service mock on copied imports without affecting later plain imports', () => {
    const { imports } = ngMocks.guts(Page, Service);
    TestBed.configureTestingModule({ imports: [...imports!] });
    const local =
      TestBed.createComponent(Page).debugElement.injector.get(
        Service,
      );
    expect(isMockOf(local, Service)).toBe(true);
    expect(local.read()).toBeUndefined();

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [Page] });
    expect(
      TestBed.createComponent(Page)
        .debugElement.injector.get(Service)
        .read(),
    ).toBe('real');
  });

  it('mocks a view provider on the editor', () => {
    TestBed.configureTestingModule(ngMocks.guts(Editor, Service));
    const local =
      TestBed.createComponent(Editor).debugElement.injector.get(
        Service,
      );
    expect(isMockOf(local, Service)).toBe(true);
    expect(local).not.toBe(ngMocks.get(Service));
  });
});
