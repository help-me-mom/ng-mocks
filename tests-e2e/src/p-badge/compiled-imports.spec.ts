import { NgComponentOutlet } from '@angular/common';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { getMockedNgDefOf, MockModule, ngMocks } from 'ng-mocks';
import { SharedModule } from 'primeng/api';
import { Badge } from 'primeng/badge';

@Component({
  selector: 'badge-dashboard',
  standalone: true,
  imports: [NgComponentOutlet],
  template:
    '<ng-container *ngComponentOutlet="widget()"></ng-container>',
})
class Dashboard {
  public readonly widget = signal<typeof Badge | null>(Badge);
}

/**
 * PrimeNG's compiled badge imports SharedModule privately.
 * Rendering the badge must not let an earlier mock hide the real module.
 */
describe('p-badge:compiled imports', () => {
  afterEach(() => ngMocks.reset());

  it('uses the child injector only while the widget is active', () => {
    const earlier = MockModule(SharedModule);
    const fixture = TestBed.createComponent(Dashboard);
    fixture.detectChanges();

    const badge = fixture.debugElement.query(By.directive(Badge));
    expect(
      badge.injector.get(SharedModule) instanceof SharedModule,
    ).toBe(true);
    expect(() => getMockedNgDefOf(earlier, 'm')).toThrow(
      new Error(`There is no mock for ${SharedModule.name}`),
    );

    fixture.componentInstance.widget.set(null);
    fixture.detectChanges();
    expect(
      fixture.debugElement.query(By.directive(Badge)),
    ).toBeNull();
    expect(getMockedNgDefOf(earlier, 'm')).toBe(earlier);
  });

  it('recognizes the real module after creating the view', () => {
    const earlier = MockModule(SharedModule);
    TestBed.configureTestingModule({ imports: [Badge] });
    const fixture = TestBed.createComponent(Badge);
    fixture.detectChanges();

    expect(
      fixture.debugElement.injector.get(SharedModule) instanceof
        SharedModule,
    ).toBe(true);
    expect(() => getMockedNgDefOf(earlier, 'm')).toThrow(
      new Error(`There is no mock for ${SharedModule.name}`),
    );
  });
});
