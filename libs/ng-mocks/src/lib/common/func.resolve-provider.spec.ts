import compilerModule from './core.compiler-module';
import { getProviderRecipeKey } from './func.resolve-provider';

/**
 * The root compiler selects Ivy provider precedence. View Engine checks
 * the class first. Verify one getter read per selection and fallback to
 * the value when the optional class is absent.
 */
describe('getProviderRecipeKey:View Engine', () => {
  // The root runner uses Ivy. Only change the library's compiler marker.
  // The spread cases in mock-builder-cache/optional-alias exercise both engines.
  const metadata = Object.getOwnPropertyDescriptor(
    compilerModule,
    'ɵmod',
  );

  beforeEach(() => {
    Reflect.deleteProperty(compilerModule, 'ɵmod');
  });

  afterEach(() => {
    if (metadata) {
      Object.defineProperty(compilerModule, 'ɵmod', metadata);
    }
  });

  it('uses the class before the alias and reads its getter once per selection', () => {
    class Service {}
    let reads = 0;
    const provider = {
      provide: 'service',
      get useClass() {
        reads += 1;
        return Service;
      },
      useExisting: 'fallback',
    };
    const selection = {};

    expect(getProviderRecipeKey(provider, 'data')).toBe('useClass');
    expect(reads).toBe(0);
    expect(getProviderRecipeKey(provider, undefined, selection)).toBe(
      'useClass',
    );
    expect(getProviderRecipeKey(provider, undefined, selection)).toBe(
      'useClass',
    );
    expect(reads).toBe(1);
  });

  it('retains the value when the optional class is absent', () => {
    const provider = {
      provide: 'enabled',
      useClass: undefined,
      useValue: false,
    };

    expect(getProviderRecipeKey(provider)).toBe('useValue');
  });
});
