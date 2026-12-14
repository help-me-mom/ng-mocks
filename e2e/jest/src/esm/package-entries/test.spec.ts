import { Injectable, NgModule } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { jest } from '@jest/globals';
import {
  MockInstance,
  MockModule,
  MockProvider,
  MockService,
  ngMocks,
} from 'ng-mocks';

@Injectable()
class KeptService {
  public read(): string {
    return 'real';
  }
}

@Injectable()
class TargetService {
  public read(): string {
    return 'original';
  }
}

@NgModule({ providers: [KeptService] })
class TargetModule {}

// A test setup file can configure the ESM entry before a dependency loads CommonJS.
ngMocks.globalKeep(KeptService);
ngMocks.defaultMock(TargetService, () => ({ read: () => 'default' }));
const commonJs =
  jest.requireActual<typeof import('ng-mocks')>('ng-mocks');

describe('package entries:shared setup', () => {
  MockInstance.scope();

  afterAll(() => {
    ngMocks.globalWipe(KeptService);
    ngMocks.globalWipe(TargetService);
  });

  it('keeps the service configured before loading CommonJS', () => {
    expect(commonJs.MockModule).not.toBe(MockModule);
    TestBed.configureTestingModule({
      imports: [commonJs.MockModule(TargetModule)],
    });

    expect(TestBed.inject(KeptService).read()).toBe('real');
  });

  it('applies the default mock configured before loading CommonJS', () => {
    TestBed.configureTestingModule({
      providers: [commonJs.MockProvider(TargetService)],
    });

    expect(TestBed.inject(TargetService).read()).toBe('default');
  });

  it('restores the setup spy factory after a temporary CommonJS default', () => {
    const initial = MockService(TargetService);
    expect(jest.isMockFunction(initial.read)).toBe(true);

    commonJs.ngMocks.autoSpy('default');
    try {
      expect(
        jest.isMockFunction(MockService(TargetService).read),
      ).toBe(false);
    } finally {
      commonJs.ngMocks.autoSpy('reset');
    }

    const restored = commonJs.MockService(TargetService);
    expect(jest.isMockFunction(restored.read)).toBe(true);
    expect(restored.read).not.toBe(initial.read);
  });

  it('restores a CommonJS Jest factory after an ESM default', () => {
    // Only the CommonJS entry has a module-scoped jest global.
    commonJs.ngMocks.autoSpy('jest');
    try {
      expect(
        jest.isMockFunction(MockService(TargetService).read),
      ).toBe(true);
      ngMocks.autoSpy('default');
      try {
        expect(
          jest.isMockFunction(MockService(TargetService).read),
        ).toBe(false);
      } finally {
        ngMocks.autoSpy('reset');
      }

      const restored = MockService(TargetService);
      expect(jest.isMockFunction(restored.read)).toBe(true);
      expect(jest.mocked(restored.read).getMockName()).toBe(
        'TargetService.read',
      );
    } finally {
      commonJs.ngMocks.autoSpy('reset');
    }
  });

  it('recognizes a method installed through the other entry on its own target', () => {
    const read = () => 'replacement';
    const target = { read: () => 'original' };
    ngMocks.stubMember(target, 'read', read);

    expect(commonJs.ngMocks.stub(target, 'read')).toBe(read);
    expect(target.read()).toBe('replacement');
    expect(commonJs.ngMocks.stub({ read }, 'read')).not.toBe(read);
  });

  it('keeps a generated setter local when the other entry adds a getter', () => {
    const source = { value: 0 };
    const target = { value: 0 };
    ngMocks.stub(source, 'value', 'get');
    const setter = ngMocks.stub(source, 'value', 'set');
    source.value = 1;
    ngMocks.stubMember(target, 'value', setter, 'set');

    commonJs.ngMocks.stub(target, 'value', 'get');
    target.value = 2;
    expect(source.value).toBe(1);
    expect(target.value).toBe(2);
    source.value = 3;
    expect(source.value).toBe(3);
    expect(target.value).toBe(2);
  });

  it('restores the outer customization across package entries', () => {
    MockInstance(TargetService, 'read', () => 'outer');
    MockInstance.remember();
    try {
      commonJs.MockInstance(TargetService, 'read', () => 'inner');
      TestBed.configureTestingModule({
        providers: [MockProvider(TargetService)],
      });
      expect(TestBed.inject(TargetService).read()).toBe('inner');
    } finally {
      TestBed.resetTestingModule();
      MockInstance.restore();
    }

    TestBed.configureTestingModule({
      providers: [MockProvider(TargetService)],
    });
    expect(TestBed.inject(TargetService).read()).toBe('outer');
  });
});
