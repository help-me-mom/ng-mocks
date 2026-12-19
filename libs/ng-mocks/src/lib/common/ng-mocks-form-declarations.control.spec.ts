import { preserveFormControl } from './ng-mocks-form-declarations';

// Angular 21 can drop the control definition during a TestBed override.
// The root compiler preserves it. See tests/ng-mocks-change/signal-export-as.spec.ts.
describe('ng-mocks-form-declarations:control', () => {
  it('restores a compiled control without replacing the new directive definition', () => {
    class Field {
      public static ɵdir: {
        controlDef?: object;
        exportAs: string[];
      } = { exportAs: ['edit'] };
      public get controlValueAccessor() {
        return undefined;
      }
      public ɵngControlCreate(): void {}
    }

    const controlDef = { passThroughInput: 'formField' };
    const original = new Map([['ɵdir', { value: { controlDef } }]]);
    preserveFormControl(Field, original);

    expect(Field.ɵdir.controlDef).toBe(controlDef);
    expect(Field.ɵdir.exportAs).toEqual(['edit']);
    preserveFormControl(
      Field,
      new Map([['ɵdir', { value: { controlDef: {} } }]]),
    );
    expect(Field.ɵdir.controlDef).toBe(controlDef);
  });

  it('leaves a directive alone when no control was compiled', () => {
    class Field {
      public static ɵdir = { controlDef: undefined };
      public get controlValueAccessor() {
        return undefined;
      }
      public ɵngControlCreate(): void {}
    }
    preserveFormControl(
      Field,
      new Map([['ɵdir', { get: () => ({}) }]]),
    );
    preserveFormControl(Field, new Map([['ɵdir', {}]]));
    expect(Field.ɵdir.controlDef).toBeUndefined();
  });
});
