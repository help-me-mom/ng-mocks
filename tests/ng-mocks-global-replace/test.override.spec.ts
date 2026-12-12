import { Component, forwardRef, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  MockBuilder,
  MockModule,
  MockRender,
  ngMocks,
} from 'ng-mocks';

@Component({
  selector: 'target1-ng-mocks-global-replace-override',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ name }}',
})
class Target1Component {
  public readonly name = 'target1';

  public target1() {
    return true;
  }
}

@Component({
  selector: 'target1-ng-mocks-global-replace-override',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ name }}',
})
class Fake1Component {
  public readonly name = 'fake1';

  public fake1() {
    return true;
  }
}

@Component({
  selector: 'target2-ng-mocks-global-replace-override',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ name }}',
})
class Target2Component {
  public readonly name = 'target2';
}

@Component({
  selector: 'target2-ng-mocks-global-replace-override',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: '{{ name }}',
})
class Fake2Component {
  public readonly name = 'fake2';
}

@NgModule({
  declarations: [Target1Component, Target2Component],
  exports: [Target1Component, Target2Component],
})
class TargetModule {}

describe('ng-mocks-global-replace:forwardRef', () => {
  afterEach(() => ngMocks.globalWipe(Target1Component));

  it('replaces a component through global forward references', async () => {
    ngMocks.globalReplace(
      forwardRef(() => Target1Component),
      forwardRef(() => Fake1Component),
    );
    await MockBuilder(null, TargetModule);
    const fixture = MockRender(
      '<target1-ng-mocks-global-replace-override></target1-ng-mocks-global-replace-override>',
    );
    expect(ngMocks.formatText(fixture)).toBe('fake1');
  });

  it('replaces a component through builder forward references', async () => {
    await MockBuilder(null, TargetModule).replace(
      forwardRef(() => Target1Component),
      forwardRef(() => Fake1Component),
    );
    const fixture = MockRender(
      '<target1-ng-mocks-global-replace-override></target1-ng-mocks-global-replace-override>',
    );
    expect(ngMocks.formatText(fixture)).toBe('fake1');
  });
});

describe('ng-mocks-global-replace:override', () => {
  afterAll(() => {
    ngMocks.globalWipe(Target1Component);
    ngMocks.globalWipe(Target2Component);
  });

  describe('replacing Target1Component', () => {
    beforeEach(async () => {
      ngMocks.globalReplace(Target1Component, Fake1Component);

      return TestBed.configureTestingModule({
        imports: [MockModule(TargetModule)],
      }).compileComponents();
    });

    it('renders fake Target1Component', () => {
      expect(
        MockRender(
          '<target2-ng-mocks-global-replace-override></target2-ng-mocks-global-replace-override>',
        ).nativeElement.innerHTML,
      ).toContain(
        '<target2-ng-mocks-global-replace-override></target2-ng-mocks-global-replace-override>',
      );
      ngMocks.flushTestBed();
      expect(
        MockRender(
          '<target1-ng-mocks-global-replace-override></target1-ng-mocks-global-replace-override>',
        ).nativeElement.innerHTML,
      ).toContain(
        '<target1-ng-mocks-global-replace-override>fake1</target1-ng-mocks-global-replace-override>',
      );
    });
  });

  describe('replacing Target2Component', () => {
    beforeEach(async () => {
      ngMocks.globalReplace(Target2Component, Fake2Component);

      return TestBed.configureTestingModule({
        imports: [MockModule(TargetModule)],
      }).compileComponents();
    });

    it('renders fake Target2Component too', () => {
      expect(
        MockRender(
          '<target2-ng-mocks-global-replace-override></target2-ng-mocks-global-replace-override>',
        ).nativeElement.innerHTML,
      ).toContain(
        '<target2-ng-mocks-global-replace-override>fake2</target2-ng-mocks-global-replace-override>',
      );
      ngMocks.flushTestBed();
      expect(
        MockRender(
          '<target1-ng-mocks-global-replace-override></target1-ng-mocks-global-replace-override>',
        ).nativeElement.innerHTML,
      ).toContain(
        '<target1-ng-mocks-global-replace-override>fake1</target1-ng-mocks-global-replace-override>',
      );
    });
  });
});
