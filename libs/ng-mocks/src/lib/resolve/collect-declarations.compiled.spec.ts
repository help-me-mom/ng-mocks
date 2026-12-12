import coreDefineProperty from '../common/core.define-property';
import funcGetGlobal from '../common/func.get-global';

import collectDeclarations from './collect-declarations';

describe('collect-declarations:compiled bindings', () => {
  let reflectionOverride: PropertyDescriptor | undefined;

  beforeEach(() => {
    reflectionOverride = Object.getOwnPropertyDescriptor(
      funcGetGlobal(),
      '__ngMocksReflectComponentType',
    );
    coreDefineProperty(
      funcGetGlobal(),
      '__ngMocksReflectComponentType',
      false,
    );
  });

  afterEach(() => {
    if (reflectionOverride) {
      Object.defineProperty(
        funcGetGlobal(),
        '__ngMocksReflectComponentType',
        reflectionOverride,
      );
    } else {
      delete funcGetGlobal().__ngMocksReflectComponentType;
    }
  });

  it('leaves a derived directive without hosts when its compiled host list is null', () => {
    class Host {}
    class Base {}
    class Child extends Base {}
    coreDefineProperty(Base, '__annotations__', [
      { ngMetadataName: 'Directive', hostDirectives: [Host] },
    ]);
    coreDefineProperty(Child, '__annotations__', [
      { ngMetadataName: 'Directive' },
    ]);
    coreDefineProperty(Child, 'ɵdir', { hostDirectives: null });

    expect(collectDeclarations(Child).hostDirectives).toBeUndefined();
  });

  it('keeps only local hosts when the compiled directive omits the inherited host', () => {
    class InheritedHost {}
    class LocalHost {}
    class Base {}
    class Child extends Base {}
    coreDefineProperty(Base, '__annotations__', [
      {
        ngMetadataName: 'Directive',
        hostDirectives: [InheritedHost],
      },
    ]);
    coreDefineProperty(Child, '__annotations__', [
      { ngMetadataName: 'Directive', hostDirectives: [LocalHost] },
    ]);
    coreDefineProperty(Child, 'ɵdir', {
      hostDirectives: [{ directive: LocalHost }],
    });

    expect(collectDeclarations(Child).hostDirectives).toEqual([
      LocalHost,
    ]);
  });

  it('preserves inherited hosts before a lazy group without evaluating the factory', () => {
    class InheritedHost {}
    class FirstHost {}
    class SecondHost {}
    class Base {}
    class Child extends Base {}
    const hosts = [FirstHost, SecondHost];
    coreDefineProperty(Base, '__annotations__', [
      {
        ngMetadataName: 'Directive',
        hostDirectives: [InheritedHost],
      },
    ]);
    coreDefineProperty(Child, '__annotations__', [
      { ngMetadataName: 'Component', hostDirectives: hosts },
    ]);
    let calls = 0;
    coreDefineProperty(Child, 'ɵcmp', {
      hostDirectives: [
        { directive: InheritedHost },
        () => {
          calls++;

          return hosts;
        },
      ],
    });

    expect(collectDeclarations(Child).hostDirectives).toEqual([
      InheritedHost,
      FirstHost,
      SecondHost,
    ]);
    expect(calls).toBe(0);
    expect(hosts).toEqual([FirstHost, SecondHost]);
  });

  it('reads signal model bindings from ng defs', () => {
    const actual = collectDeclarations({
      ɵcmp: {
        declaredInputs: { value: 'value' },
        inputs: { value: ['value', 1, String] },
        outputs: { valueChange: 'value' },
        standalone: true,
      },
    });

    expect(actual.inputs).toEqual([
      { name: 'value', isSignal: true, transform: String },
    ]);
    expect(actual.outputs).toEqual(['value:valueChange']);
    expect(actual.standalone).toBe(true);
  });

  it('reads string-form ng def inputs without declaredInputs', () => {
    const actual = collectDeclarations({
      ɵcmp: { inputs: { alias: 'prop' } },
    });

    expect(actual.inputs).toEqual(['prop:alias']);
    expect(actual.outputs).toEqual([]);
  });

  it('reads ng def outputs without inputs', () => {
    const actual = collectDeclarations({
      ɵcmp: { outputs: { valueChange: 'value' } },
    });

    expect(actual.inputs).toEqual([]);
    expect(actual.outputs).toEqual(['value:valueChange']);
  });
});
