import {
  Inject,
  Injectable,
  InjectionToken,
  NgModule,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, ngMocks } from 'ng-mocks';

const LANGUAGES = new InjectionToken<string[]>('languages');
const PLUGINS = new InjectionToken<string[]>('plugins');

@Injectable()
class Settings {
  public constructor(
    @Inject(LANGUAGES) public readonly languages: string[],
    @Inject(PLUGINS) public readonly plugins: string[],
  ) {}
}

@NgModule({
  providers: [
    Settings,
    { provide: LANGUAGES, multi: true, useValue: 'en' },
    { provide: PLUGINS, multi: true, useValue: 'app' },
  ],
})
class SettingsModule {}

/**
 * A mocked module can omit several multi providers at once.
 * A late registration must replace only the matching empty array.
 */
describe('MockBuilder:multiple multi tokens', () => {
  it('retains the other multi mock after a late registration', () => {
    TestBed.configureTestingModule(
      MockBuilder(Settings, SettingsModule).build(),
    );
    TestBed.configureTestingModule({
      providers: [
        { provide: LANGUAGES, multi: true, useValue: 'fr' },
      ],
    });

    const settings = ngMocks.get(Settings);
    expect(settings.languages).toEqual(['fr']);
    expect(settings.plugins).toEqual([]);
    expect(settings.plugins).toBe(ngMocks.get(PLUGINS));
  });
});
