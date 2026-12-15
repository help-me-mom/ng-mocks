import { Component, InjectionToken } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ngMocks } from 'ng-mocks';

const THEME = new InjectionToken<string>('theme');

@Component({
  selector: 'target-fixture',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template:
    '<button (click)="clicks = clicks + 1"></button><ng-template #body></ng-template>',
})
class TargetComponent {
  public clicks = 0;
}

describe('ng-mocks-find:destroyed fixtures', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [TargetComponent],
    });
  });

  it('finds and clicks the button in the latest surviving fixture', () => {
    const first = TestBed.createComponent(TargetComponent);
    first.detectChanges();
    const second = TestBed.createComponent(TargetComponent);
    second.detectChanges();
    const button = ngMocks.find(first, 'button');
    expect(ngMocks.find('button')).toBe(
      ngMocks.find(second, 'button'),
    );

    // TestBed retains destroyed fixtures until teardown.
    second.destroy();
    expect(ngMocks.find('button')).toBe(button);
    expect(ngMocks.findAll('button')).toEqual([button]);
    ngMocks.click('button');
    expect(first.componentInstance.clicks).toBe(1);
    expect(second.componentInstance.clicks).toBe(0);
  });

  it('ignores a fixture whose component was destroyed directly', () => {
    const first = TestBed.createComponent(TargetComponent);
    first.detectChanges();
    const second = TestBed.createComponent(TargetComponent);
    second.detectChanges();
    expect(ngMocks.findInstance(first, TargetComponent)).toBe(
      first.componentInstance,
    );
    expect(ngMocks.findInstance(TargetComponent)).toBe(
      second.componentInstance,
    );

    // Destroying the host view does not call the fixture's destroy method.
    second.componentRef.destroy();
    expect(second.componentRef.hostView.destroyed).toBe(true);

    expect(ngMocks.findInstance(TargetComponent)).toBe(
      first.componentInstance,
    );
    const instances = ngMocks.findInstances(TargetComponent);
    expect(instances.length).toBe(1);
    expect(instances[0]).toBe(first.componentInstance);
  });

  it('skips multiple destroyed fixtures when looking up a template', () => {
    const first = TestBed.createComponent(TargetComponent);
    first.detectChanges();
    const second = TestBed.createComponent(TargetComponent);
    second.detectChanges();
    const third = TestBed.createComponent(TargetComponent);
    third.detectChanges();
    const anchor = ngMocks.reveal(first, '#body');
    const body = ngMocks.findTemplateRef(first, 'body');

    second.destroy();
    expect(ngMocks.reveal('#body')).toBe(
      ngMocks.reveal(third, '#body'),
    );
    third.destroy();

    expect(ngMocks.reveal('#body')).toBe(anchor);
    expect(
      ngMocks.findTemplateRef('body').elementRef.nativeElement,
    ).toBe(body.elementRef.nativeElement);
  });

  it('keeps scoped lookups out of TestBed after the last fixture is destroyed', () => {
    let calls = 0;
    TestBed.configureTestingModule({
      providers: [
        {
          provide: THEME,
          useFactory: () => {
            calls += 1;
            return 'dark';
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(TargetComponent);
    fixture.detectChanges();
    expect(ngMocks.find('button')).toBeDefined();

    fixture.destroy();

    expect(ngMocks.find('button', undefined)).toBeUndefined();
    expect(ngMocks.findInstance('button', THEME, 'light')).toBe(
      'light',
    );
    expect(ngMocks.findInstances('button', THEME)).toEqual([]);
    expect(calls).toBe(0);
    expect(ngMocks.findInstance(THEME)).toBe('dark');
    expect(calls).toBe(1);
  });
});
