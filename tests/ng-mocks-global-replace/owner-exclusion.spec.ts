import {
  Injectable,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Pipe({ name: 'label', ['standalone' as never]: false })
class LabelPipe implements PipeTransform {
  public transform(value: string) {
    return 'original ' + value;
  }
}

@Pipe({ name: 'label', ['standalone' as never]: false })
class FakePipe implements PipeTransform {
  public transform(value: string) {
    return 'replacement ' + value;
  }
}

@Injectable()
class FeatureService {}

@NgModule({ declarations: [LabelPipe], exports: [LabelPipe] })
class LabelModule {}

@NgModule({ declarations: [FakePipe], exports: [FakePipe] })
class FakeModule {}

@NgModule({ imports: [FakeModule], providers: [FeatureService] })
class FeatureModule {}

/**
 * TestBed removes the module that originally declared the replacement pipe.
 * Excluding a provider on its parent must not give the pipe a second owner.
 */
describe('ng-mocks-global-replace:excluded owner', () => {
  it('uses the replacement after removing its owner and excluding a service', async () => {
    TestBed.overrideModule(FeatureModule, { set: { imports: [] } });
    await MockBuilder(LabelModule)
      .keep(FeatureModule)
      .exclude(FeatureService)
      .replace(LabelPipe, FakePipe);

    const fixture = MockRender('{{ "label" | label }}');
    expect(ngMocks.formatText(fixture)).toBe('replacement label');
    expect(() => ngMocks.get(FeatureService)).toThrow();
  });
});
