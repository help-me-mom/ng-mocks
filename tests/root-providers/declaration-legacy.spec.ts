import { Component, Inject, Optional, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockBuilder, NG_MOCKS_ROOT_PROVIDERS } from 'ng-mocks';

// View Engine emitted this field. Angular versions differ in whether they still read it.
class LegacyRoot {
  public static readonly ngInjectableDef = {
    factory: () => new LegacyRoot(),
    providedIn: 'root',
    value: undefined,
  };
  public readonly value = 'real';
}

class Child extends LegacyRoot {}

@Component({
  selector: 'legacy-child-owner',
  standalone: true,
  template: '',
})
class ChildOwner {
  public readonly value = inject(Child, { optional: true });
}

@Component({
  selector: 'legacy-constructor-owner',
  standalone: true,
  template: '',
})
class ConstructorOwner {
  public constructor(
    @Inject(LegacyRoot)
    @Optional()
    public readonly value: LegacyRoot | null,
  ) {}
}

@Component({
  selector: 'legacy-field-owner',
  standalone: true,
  template: '',
})
class FieldOwner {
  public readonly value = inject(LegacyRoot, { optional: true });
}

describe('root-providers:legacy injectable definitions', () => {
  it('keeps a child with inherited metadata absent in native and scoped TestBed', async () => {
    TestBed.configureTestingModule({ imports: [ChildOwner] });
    expect(
      TestBed.createComponent(ChildOwner).componentInstance.value,
    ).toBeNull();
    TestBed.resetTestingModule();

    await MockBuilder()
      .keep(NG_MOCKS_ROOT_PROVIDERS)
      .keep(ChildOwner, { rootDependencies: 'mock' });
    expect(
      TestBed.createComponent(ChildOwner).componentInstance.value,
    ).toBeNull();
  });

  it('uses the same legacy registration and factory that native Angular accepts', async () => {
    TestBed.configureTestingModule({ imports: [FieldOwner] });
    const native =
      TestBed.createComponent(FieldOwner).componentInstance.value;
    TestBed.resetTestingModule();

    // A second consumer can require a mock of the same root. The field owner still requests the real service.
    await MockBuilder(ConstructorOwner).keep(FieldOwner, {
      rootDependencies: 'keep',
    });
    const scoped =
      TestBed.createComponent(FieldOwner).componentInstance.value;
    expect(scoped?.value).toBe(native?.value);
    expect(scoped === null).toBe(native === null);
  });
});
