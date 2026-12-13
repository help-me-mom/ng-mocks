import { Directive } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import coreDefineProperty from '../common/core.define-property';
import funcGetGlobal from '../common/func.get-global';

import collectDeclarations from './collect-declarations';

@Directive({ standalone: true })
class BaseDirective {
  public value = '';
}

describe('collect-declarations:inputs', () => {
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

  it('uses the effective compiled transform while retaining explicit required metadata', () => {
    const inputs = [
      { name: 'value', required: true, transform: String },
    ];
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Component', inputs }],
      ɵcmp: {
        declaredInputs: { value: 'value' },
        inputs: { value: ['value', 0, Number] },
      },
    });

    expect(actual.Component.inputs).toEqual([
      { name: 'value', required: true, transform: Number },
    ]);
    expect(actual.Component.inputs).not.toBe(inputs);
    expect(inputs).toEqual([
      { name: 'value', required: true, transform: String },
    ]);
  });

  it('removes a class input transform when the effective compiled binding has none', () => {
    const inputs = [{ name: 'value', transform: String }];
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Component', inputs }],
      ɵcmp: {
        declaredInputs: { value: 'value' },
        inputs: { value: ['value', 0, null] },
      },
    });

    expect(actual.Component.inputs).toEqual(['value']);
    expect(actual.Component.inputs).not.toBe(inputs);
    expect(inputs).toEqual([{ name: 'value', transform: String }]);
  });

  it('preserves legacy directive transforms stored by the compiled runtime field name', () => {
    const inputs = [
      { name: 'value', alias: 'publicValue', transform: Number },
    ];
    const inputTransforms = { a: Number };
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Directive', inputs }],
      ɵdir: {
        declaredInputs: { publicValue: 'value' },
        inputs: { publicValue: 'a' },
        inputTransforms,
      },
    });

    expect(actual.Directive.inputs).toEqual([
      { name: 'value', alias: 'publicValue', transform: Number },
    ]);
    expect(actual.Directive.inputs).not.toBe(inputs);
    expect(inputs).toEqual([
      { name: 'value', alias: 'publicValue', transform: Number },
    ]);
    expect(inputTransforms).toEqual({ a: Number });
  });

  it('deduplicates formatted input aliases without modifying their annotation array', () => {
    const inputs = ['value : publicValue'];
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Component', inputs }],
      ɵcmp: {
        declaredInputs: { publicValue: 'value' },
        inputs: { publicValue: 'value' },
      },
    });

    expect(actual.Component.inputs).toEqual(['value : publicValue']);
    expect(actual.Component.inputs).not.toBe(inputs);
    expect(inputs).toEqual(['value : publicValue']);
  });

  it('enriches existing input metadata with signal flags and transforms while preserving required', () => {
    const inputs = [
      { name: 'value', alias: 'publicValue', required: true },
    ];
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Component', inputs }],
      ɵcmp: {
        declaredInputs: { publicValue: 'value' },
        inputs: { publicValue: ['value', 1, String] },
      },
    });

    expect(actual.Component.inputs).toEqual([
      {
        name: 'value',
        alias: 'publicValue',
        required: true,
        isSignal: true,
        transform: String,
      },
    ]);
    expect(inputs).toEqual([
      { name: 'value', alias: 'publicValue', required: true },
    ]);
  });

  it('uses explicit class input names when an older compiler reports the alias as the declared name', () => {
    const actual = collectDeclarations({
      __annotations__: [
        {
          ngMetadataName: 'Component',
          inputs: ['value : publicValue'],
        },
      ],
      ɵcmp: {
        declaredInputs: { publicValue: 'publicValue' },
        inputs: { publicValue: 'value' },
      },
    });

    expect(actual.inputs).toEqual(['value:publicValue']);
    expect(actual.Component.inputs).toEqual(['value : publicValue']);
  });

  it('recovers the inherited field when the compiler repeats its public alias', () => {
    class Parent {}
    class Child extends Parent {}

    coreDefineProperty(Parent, '__annotations__', [
      { ngMetadataName: 'Directive', inputs: ['value: publicValue'] },
    ]);
    coreDefineProperty(Child, '__annotations__', [
      { ngMetadataName: 'Directive' },
    ]);
    coreDefineProperty(Child, 'ɵdir', {
      declaredInputs: { publicValue: 'publicValue' },
      inputs: { publicValue: 'value' },
    });

    const actual = collectDeclarations(Child);

    expect(actual.inputs).toEqual(['value:publicValue']);
    expect(actual.Directive.inputs).toEqual(actual.inputs);
  });

  it('recognizes an added input that the child compiled before a second base override', async () => {
    class Intermediate extends BaseDirective {}
    class Child extends Intermediate {}

    TestBed.overrideDirective(Intermediate, {
      add: { inputs: ['value: added'] },
    });
    await TestBed.compileComponents();
    coreDefineProperty(Child, '__annotations__', [
      { ngMetadataName: 'Directive' },
    ]);
    // Older JIT compilers store the alias in both input maps.
    coreDefineProperty(Child, 'ɵdir', {
      declaredInputs: { added: 'added' },
      inputs: { added: 'value' },
    });
    TestBed.overrideDirective(Intermediate, {
      set: { inputs: ['value: updated'] },
    });
    await TestBed.compileComponents();

    expect(collectDeclarations(Child).inputs).toEqual([
      'value:added',
    ]);
  });

  it('keeps an unaliased declared name when the runtime field is minified', () => {
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Directive' }],
      ɵdir: {
        declaredInputs: { publicValue: 'publicValue' },
        inputs: { publicValue: 'a' },
      },
    });

    expect(actual.inputs).toEqual(['publicValue']);
    expect(actual.Directive.inputs).toEqual(['publicValue']);
  });

  it('prefers an effective compiled field over a stale class input annotation', () => {
    const inputs = ['original : publicValue'];
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Component', inputs }],
      ɵcmp: {
        declaredInputs: { publicValue: 'effective' },
        inputs: { publicValue: 'a' },
      },
    });

    expect(actual.inputs).toEqual(['effective:publicValue']);
    expect(actual.Component.inputs).toEqual([
      'original : publicValue',
      'effective:publicValue',
    ]);
    expect(inputs).toEqual(['original : publicValue']);
  });

  it('preserves an unaliased compiled override when the original annotation names another field', () => {
    const inputs = ['original : publicValue'];
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Directive', inputs }],
      ɵdir: {
        declaredInputs: { publicValue: 'publicValue' },
        inputs: { publicValue: 'publicValue' },
      },
    });

    expect(actual.inputs).toEqual(['publicValue']);
    expect(actual.Directive.inputs).toEqual([
      'original : publicValue',
      'publicValue',
    ]);
    expect(inputs).toEqual(['original : publicValue']);
  });

  it('uses the compiled field when declared input metadata is absent and the annotation is stale', () => {
    const inputs = ['original : publicValue'];
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Directive', inputs }],
      ɵdir: {
        inputs: { publicValue: 'effective' },
      },
    });

    expect(actual.inputs).toEqual(['effective:publicValue']);
    expect(actual.Directive.inputs).toEqual([
      'original : publicValue',
      'effective:publicValue',
    ]);
    expect(inputs).toEqual(['original : publicValue']);
  });

  it('retains declared input names when a minified field has no explicit class binding', () => {
    const actual = collectDeclarations({
      __annotations__: [{ ngMetadataName: 'Directive' }],
      ɵdir: {
        declaredInputs: { publicValue: 'value' },
        inputs: { publicValue: 'a' },
      },
    });

    expect(actual.inputs).toEqual(['value:publicValue']);
    expect(actual.Directive.inputs).toEqual(['value:publicValue']);
  });
});
