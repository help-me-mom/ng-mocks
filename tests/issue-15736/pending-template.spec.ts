import { Component } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';

import { MockComponent } from 'ng-mocks';

@Component({
  selector: 'companion-15736',
  standalone: false,
  template: '',
})
class CompanionComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15736
describe('issue-15736:pending template', () => {
  it('preserves the declaration error before Angular resolves a standalone template', async () => {
    // Let TestBed save its resource queue before registering this JIT-only class.
    // Resetting the module then removes the pending URL without loading it.
    await TestBed.compileComponents();
    try {
      class PendingComponent {}
      Component({
        selector: 'pending-15736',
        standalone: true,
        templateUrl: 'pending-15736.html',
      })(PendingComponent);

      // ng-mocks wraps the singleton. Its prototype still exposes Angular's
      // original public instance method, which only reads the decorator here.
      const native: TestBed = TestBed.prototype;
      let nativeMessage = '';
      try {
        native.configureTestingModule.call(getTestBed(), {
          declarations: [PendingComponent],
        });
      } catch (error) {
        nativeMessage = (error as Error).message;
      }
      expect(nativeMessage).toContain(PendingComponent.name);
      expect(nativeMessage).toContain('standalone');
      expect(nativeMessage).toContain('"imports"');

      const companion = MockComponent(CompanionComponent);
      expect(() =>
        TestBed.configureTestingModule({
          declarations: [PendingComponent, companion],
        }),
      ).toThrow(new Error(nativeMessage));
    } finally {
      TestBed.resetTestingModule();
    }
  });
});
