import {
  Component,
  Directive,
  NgModule,
  Pipe,
  PipeTransform,
} from '@angular/core';

import {
  isMockOf,
  Mock,
  MockComponent,
  MockDirective,
  MockModule,
  MockPipe,
} from 'ng-mocks';

@Pipe({
  name: 'target',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetPipe implements PipeTransform {
  protected name = 'pipe:';

  public transform(value: string): any {
    return `${this.name}${value}`;
  }
}

@Component({
  selector: 'target-is-mock-of',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
  template: 'target',
})
class TargetComponent {}

@Directive({
  selector: 'target-is-mock-of',
  ['standalone' as never /* TODO: remove after upgrade to a14 */]: false,
})
class TargetDirective {}

@NgModule({
  declarations: [TargetComponent, TargetDirective, TargetPipe],
})
class TargetModule {}

const getPrototypes = (cls: any): any[] => {
  const prototypes: any[] = [];
  let prototype = Object.getPrototypeOf(cls);
  do {
    prototypes.push(prototype);
    prototype = Object.getPrototypeOf(prototype);
  } while (prototype);

  return prototypes;
};

describe('isMockOf', () => {
  it('keeps the original declaration when a getter shadows the constructor', () => {
    const mock = MockComponent(TargetComponent);
    const instance = new mock();
    let reads = 0;
    Object.defineProperty(instance, 'constructor', {
      get: () => {
        reads += 1;
        return TargetDirective;
      },
    });

    expect(isMockOf(instance, TargetComponent)).toBe(true);
    expect(isMockOf(instance, TargetComponent, 'c')).toBe(true);
    expect(isMockOf(instance, TargetDirective, 'd')).toBe(false);
    expect(reads).toBe(0);
  });

  it('detects module', () => {
    const mock = MockModule(TargetModule);
    expect(isMockOf(new mock(), TargetModule, 'm')).toBeTruthy();
    expect(
      isMockOf(new TargetModule(), TargetModule, 'm'),
    ).toBeFalsy();

    const prototypes = getPrototypes(mock);
    expect(prototypes).toContain(Mock);
  });

  it('detects pipe', () => {
    const mock = MockPipe(TargetPipe);
    expect(isMockOf(new mock(), TargetPipe, 'p')).toBeTruthy();
    expect(isMockOf(new TargetPipe(), TargetPipe, 'p')).toBeFalsy();

    const prototypes = getPrototypes(mock);
    expect(prototypes).toContain(Mock);
  });

  it('detects directive', () => {
    const mock = MockDirective(TargetDirective);
    expect(isMockOf(new mock(), TargetDirective, 'd')).toBeTruthy();
    expect(
      isMockOf(new TargetDirective(), TargetDirective, 'd'),
    ).toBeFalsy();

    const prototypes = getPrototypes(mock);
    expect(prototypes).toContain(Mock);
  });

  it('detects components', () => {
    const mock = MockComponent(TargetComponent);
    expect(isMockOf(new mock(), TargetComponent, 'c')).toBeTruthy();
    expect(
      isMockOf(new TargetComponent(), TargetComponent, 'c'),
    ).toBeFalsy();

    const prototypes = getPrototypes(mock);
    expect(prototypes).toContain(Mock);
  });

  it('detects mocks', () => {
    const mock = MockComponent(TargetComponent);
    expect(isMockOf(new mock(), TargetComponent)).toBeTruthy();
    expect(
      isMockOf(new TargetComponent(), TargetComponent),
    ).toBeFalsy();

    const prototypes = getPrototypes(mock);
    expect(prototypes).toContain(Mock);
  });
});
