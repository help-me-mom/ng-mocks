import { UpperCasePipe } from '@angular/common';
import {
  Component,
  Injector,
  ɵReflectionCapabilities as ReflectionCapabilities,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockComponent, ngMocks } from 'ng-mocks';

@Component({
  selector: 'compiled-pipe-host-15736',
  standalone: false,
  template: "{{ 'compiled' | uppercase }}",
})
class HostComponent {}

// @see https://github.com/help-me-mom/ng-mocks/issues/15736
describe('issue-15736:compiled pipe', () => {
  it('lets Angular validate a shipped standalone pipe without its development decorators', () => {
    // Angular packages retain the compiled definition when development
    // decorators are stripped. Drop cached reflection from earlier specs too.
    const saved = [
      'decorators',
      '__ngMocksParsed',
      '__ngMocksDeclarations',
      '__ngMocksTouches',
    ].map(key => ({
      key,
      descriptor: Object.getOwnPropertyDescriptor(UpperCasePipe, key),
    }));

    try {
      for (const { key } of saved) {
        Reflect.deleteProperty(UpperCasePipe, key);
      }
      expect(
        new ReflectionCapabilities().annotations(UpperCasePipe),
      ).toEqual([]);

      TestBed.configureTestingModule({
        imports: [UpperCasePipe],
        declarations: [HostComponent],
      });
      const fixture = TestBed.createComponent(HostComponent);
      fixture.detectChanges();
      expect(ngMocks.formatText(fixture)).toBe('COMPILED');
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({
        declarations: [UpperCasePipe],
      });
      let nativeMessage = '';
      try {
        TestBed.inject(Injector);
      } catch (error) {
        nativeMessage = (error as Error).message;
      }
      expect(nativeMessage).toContain(UpperCasePipe.name);
      expect(nativeMessage).toContain('standalone');
      TestBed.resetTestingModule();

      TestBed.configureTestingModule({
        declarations: [UpperCasePipe, MockComponent(HostComponent)],
      });
      expect(() => TestBed.inject(Injector)).toThrow(
        new Error(nativeMessage),
      );
    } finally {
      try {
        TestBed.resetTestingModule();
      } finally {
        for (const { key, descriptor } of saved) {
          if (descriptor) {
            Object.defineProperty(UpperCasePipe, key, descriptor);
          } else {
            Reflect.deleteProperty(UpperCasePipe, key);
          }
        }
      }
    }
  });
});
