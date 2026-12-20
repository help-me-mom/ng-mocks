import { Pipe, PipeTransform } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { getMockedNgDefOf, MockPipe } from 'ng-mocks';

@Pipe({
  name: 'registered',
  ['standalone' as never]: false,
})
class RegisteredPipe implements PipeTransform {
  public transform(value: string): string {
    return value;
  }
}

/**
 * An earlier mock can survive a TestBed reset in the caller's hands.
 * Resolve it against the current registration, including a real pipe,
 * and preserve the supplied mock when nothing replaced it.
 */
describe('getMockedNgDefOf:previous registration', () => {
  it('resolves an earlier mock to the active mock after reset', () => {
    const first = MockPipe(RegisteredPipe, () => 'first');
    TestBed.configureTestingModule({ declarations: [first] });
    expect(getMockedNgDefOf(first, 'p')).toBe(first);
    TestBed.resetTestingModule();

    const second = MockPipe(RegisteredPipe, () => 'second');
    TestBed.configureTestingModule({ declarations: [second] });
    expect(second).not.toBe(first);
    expect(getMockedNgDefOf(first, 'p')).toBe(second);
    expect(getMockedNgDefOf(first)).toBe(second);
  });

  it('rejects an earlier mock when TestBed now declares the real pipe', () => {
    const first = MockPipe(RegisteredPipe);
    TestBed.configureTestingModule({ declarations: [first] });
    expect(getMockedNgDefOf(first)).toBe(first);
    TestBed.resetTestingModule();

    TestBed.configureTestingModule({
      declarations: [RegisteredPipe],
    });
    expect(() => getMockedNgDefOf(first, 'p')).toThrow(
      new Error(`There is no mock for ${RegisteredPipe.name}`),
    );
  });

  it('keeps an explicit mock when TestBed has no registration for it', () => {
    const pipe = MockPipe(RegisteredPipe, () => 'local');
    TestBed.configureTestingModule({});
    expect(getMockedNgDefOf(pipe, 'p')).toBe(pipe);
  });
});
