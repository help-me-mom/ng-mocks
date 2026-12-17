import { DebugElement, Directive, Injector } from '@angular/core';

import coreDefineProperty from '../../common/core.define-property';
import { rememberRendererEvent } from '../../common/ng-mocks-form-listeners';
import helperDefinePropertyDescriptor from '../../mock-service/helper.define-property-descriptor';

import { hasFormListener } from './func.is-native-control';

@Directive({
  selector: 'input[customControl]',
  standalone: false,
  host: { '(input)': 'change()' },
})
class CustomControl {
  public change(): void {}
}

describe('hasFormListener', () => {
  it('distinguishes a stale View Engine listener from a separate template listener', () => {
    // Ivy has no stored debug list. Model the entries left by View Engine's DebugRenderer2.
    const node = new DebugElement(document.createElement('div'));
    const events = [{ name: 'blur' }];
    coreDefineProperty(node, 'listeners', events);
    // A listener registered outside the view must leave this node alone.
    rememberRendererEvent(null, 'blur');
    expect(hasFormListener(node, ['blur'])).toBe(true);

    rememberRendererEvent(node, 'blur');
    expect(hasFormListener(node, ['blur'])).toBe(false);
    events.push({ name: 'blur' });
    expect(hasFormListener(node, ['blur'])).toBe(true);
  });

  it('identifies the selected listener without Ivy directive slots', () => {
    // The root runner uses Ivy. View Engine exposes only the accessor and the listeners here.
    const node = new DebugElement(document.createElement('input'));
    coreDefineProperty(
      node,
      'injector',
      Injector.create({ providers: [] }),
    );
    coreDefineProperty(node, 'listeners', [
      { name: 'input' },
      { name: 'blur' },
    ]);
    const accessor = new CustomControl();
    let reads = 0;
    helperDefinePropertyDescriptor(accessor, 'constructor', {
      get: () => {
        reads += 1;
        return Object;
      },
    });

    expect(hasFormListener(node, ['input'], accessor, 'change')).toBe(
      true,
    );
    expect(hasFormListener(node, ['blur'], accessor, 'touch')).toBe(
      false,
    );
    expect(reads).toBe(0);
  });
});
