import { InjectionToken } from '@angular/core';

import { MockRender, ngMocks } from 'ng-mocks';

describe('MockRender:inherited options', () => {
  it('defers change detection and keeps callable values intact', () => {
    class Options {
      public get detectChanges() {
        return false;
      }

      public get valueKeys() {
        return ['read'];
      }
    }

    const read = () => 'visible';
    const fixture = MockRender(
      '{{ read() }}',
      { read },
      new Options(),
    );
    expect(ngMocks.formatText(fixture)).toBe('');
    expect(fixture.componentInstance.read === read).toBe(true);

    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('visible');
  });

  it('resets the test bed and installs both provider lists', () => {
    const label = new InjectionToken<string>('label');
    const title = new InjectionToken<string>('title');
    class Options {
      public get reset() {
        return true;
      }

      public get providers() {
        return [{ provide: label, useValue: 'label' }];
      }

      public get viewProviders() {
        return [{ provide: title, useValue: 'title' }];
      }
    }

    MockRender('first');
    const fixture = MockRender('second', {}, new Options());
    expect(fixture.debugElement.injector.get(label)).toBe('label');
    expect(fixture.debugElement.injector.get(title)).toBe('title');
  });
});
