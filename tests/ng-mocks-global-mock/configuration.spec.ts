import {
  Component,
  CUSTOM_ELEMENTS_SCHEMA,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, MockRender, ngMocks } from 'ng-mocks';

@NgModule({})
class TargetModule {}

@Component({ standalone: true, template: '' })
class TargetComponent {}

@Component({
  selector: 'named-editor',
  standalone: true,
  template: '',
})
class NamedComponent {}

@Component({
  standalone: false,
  selector: 'schema-host',
  template: '<custom-tag></custom-tag>',
})
class HostComponent {}

@Component({
  standalone: false,
  selector: 'schema-child',
  template: '',
})
class ChildComponent {}

const LABEL = new InjectionToken<string>('label', {
  providedIn: TargetModule,
  factory: () => 'original',
});

describe('ng-mocks-global-mock:configuration', () => {
  afterEach(() => ngMocks.globalWipe(LABEL));

  it('respects disabled teardown when a selector has to be generated', () => {
    TestBed.configureTestingModule({
      imports: [TargetComponent],
      teardown: { destroyAfterEach: false },
    });
    const first = MockRender(TargetComponent);
    MockRender(TargetComponent, null, { reset: true });
    expect(first.componentRef.hostView.destroyed).toBe(false);
  });

  it('keeps inherited teardown for a component with its own selector', () => {
    class Setup {
      public get teardown() {
        return { destroyAfterEach: false };
      }
    }

    TestBed.configureTestingModule({ imports: [NamedComponent] });
    TestBed.configureTestingModule(new Setup());
    const first = MockRender(NamedComponent);
    MockRender(NamedComponent, null, { reset: true });
    expect(first.componentRef.hostView.destroyed).toBe(false);
  });

  it('preserves inherited schemas when real and mocked declarations share the setup', () => {
    class Setup {
      public declarations = [
        HostComponent,
        MockComponent(ChildComponent),
      ];
      public errorOnUnknownElements = true;

      public get schemas() {
        return [CUSTOM_ELEMENTS_SCHEMA];
      }
    }

    TestBed.configureTestingModule(new Setup());
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    expect(ngMocks.find(fixture, 'custom-tag')).toBeDefined();
  });

  it('preserves inherited teardown options when rendering a new wrapper', () => {
    class Setup {
      public get teardown() {
        return { destroyAfterEach: false };
      }
    }

    ngMocks.globalMock(LABEL);
    TestBed.configureTestingModule({
      imports: [TargetComponent, TargetModule],
    });
    TestBed.configureTestingModule(new Setup());
    const first = MockRender(TargetComponent);
    MockRender(TargetComponent, null, { reset: true });
    expect(first.componentRef.hostView.destroyed).toBe(false);
  });
});
