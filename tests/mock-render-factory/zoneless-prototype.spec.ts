import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { MockRender, MockRenderFactory, ngMocks } from 'ng-mocks';

describe('mock-render-factory:zoneless prototype', () => {
  // Some included runners load Zone.js, so explicit zoneless setup emits NG0914.
  ngMocks.ignoreOnConsole('warn');

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection()],
    });
  });

  it('does not copy a scheduled method back to the supplying prototype', () => {
    class Params {
      public read(): string {
        return 'original';
      }
    }

    const params = new Params();
    MockRenderFactory('', ['read'])(params);
    const before = Object.getOwnPropertyDescriptor(
      Params.prototype,
      'read',
    );
    ngMocks.stub(Params.prototype, params);

    // Reading the method after a circular copy would recurse into the prototype.
    expect(
      Object.getOwnPropertyDescriptor(Params.prototype, 'read'),
    ).toEqual(before);
  });

  it('does not copy a wrapper method back to the supplying prototype', () => {
    class Params {
      public read(): string {
        return 'original';
      }
    }

    const params = new Params();
    const wrapper = MockRenderFactory('', ['read'])(
      params,
    ).componentInstance;
    const before = Object.getOwnPropertyDescriptor(
      Params.prototype,
      'read',
    );
    ngMocks.stub(Params.prototype, wrapper);

    expect(
      Object.getOwnPropertyDescriptor(Params.prototype, 'read'),
    ).toEqual(before);
  });

  it('stops a method copy from closing a cycle between two prototypes', () => {
    class First {
      public read(): string {
        return 'first';
      }
    }

    class Second {
      public read(): string {
        return 'second';
      }
    }

    const first = new First();
    const second = new Second();
    const render = MockRenderFactory('', ['read']);
    render(first);
    render(second);
    const before = Object.getOwnPropertyDescriptor(
      Second.prototype,
      'read',
    );
    ngMocks.stub(First.prototype, second);
    expect(first.read()).toBe('second');

    ngMocks.stub(Second.prototype, first);
    expect(
      Object.getOwnPropertyDescriptor(Second.prototype, 'read'),
    ).toEqual(before);
  });

  it('allows a copy after a local method shadows the supplying prototype', () => {
    class Params {
      public read(): string {
        return 'original';
      }
    }

    const params = new Params();
    MockRenderFactory('', ['read'])(params);
    params.read = () => 'local';
    ngMocks.stub(Params.prototype, params);

    expect(new Params().read()).toBe('local');
    expect(params.read()).toBe('local');
  });

  it('keeps a copied class method connected after destroying the first fixture', async () => {
    class Params {
      public read(): string {
        return 'original';
      }
    }

    const render = MockRenderFactory('{{ read() }}', ['read']);
    const params = new Params();
    const first = render(params);
    const copy = { read: () => 'copy' };
    ngMocks.stub(copy, params);
    const second = render(copy);
    await second.whenStable();

    copy.read = () => 'from copy';
    await first.whenStable();
    expect(params.read()).toBe('from copy');
    expect(ngMocks.formatText(first)).toBe('from copy');
    first.destroy();

    params.read = () => 'next';
    await second.whenStable();
    expect(copy.read()).toBe('next');
    expect(ngMocks.formatText(second)).toBe('next');
  });

  it('shadows a class method on an object that inherits a scheduled instance', async () => {
    class Params {
      public read(): string {
        return 'parent';
      }
    }

    const render = MockRenderFactory('{{ read() }}', ['read']);
    const parent = new Params();
    const first = render(parent);
    const child: Params = Object.create(parent);
    const second = render(child);
    await second.whenStable();

    const detector = first.changeDetectorRef;
    const mark = detector.markForCheck.bind(detector);
    let checks = 0;
    ngMocks.stubMember(detector, 'markForCheck', () => {
      checks += 1;
      mark();
    });
    child.read = () => 'child';
    expect(checks).toBe(0);
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('child');
    expect(parent.read()).toBe('parent');
    expect(ngMocks.formatText(first)).toBe('parent');
  });

  it('isolates a generated accessor pair copied from a class instance', async () => {
    class Params {
      public get value(): string {
        return 'original';
      }

      public set value(_next: string) {}
    }

    ngMocks.stub(Params.prototype, 'value', 'get');
    ngMocks.stub(Params.prototype, 'value', 'set');
    const params = new Params();
    params.value = 'initial';
    const fixture = MockRenderFactory('{{ value }}', ['value'])(
      params,
    );
    await fixture.whenStable();

    const copy = ngMocks.stub({ value: '' }, params);
    expect(copy.value).toBe('initial');
    copy.value = 'local';
    expect(copy.value).toBe('local');
    expect(params.value).toBe('initial');
  });

  it('keeps a copied class accessor on its own receiver', async () => {
    class Params {
      public stored = 'initial';
      public get value(): string {
        return this.stored;
      }
      public set value(next: string) {
        this.stored = next;
      }
    }

    const render = MockRenderFactory('{{ value }}', ['value']);
    const params = new Params();
    const first = render(params);
    const copy = new Params();
    ngMocks.stub(copy, params);
    const second = render(copy);
    await second.whenStable();

    copy.value = 'updated';
    await second.whenStable();
    expect(copy.stored).toBe('updated');
    expect(ngMocks.formatText(second)).toBe('updated');
    expect(params.stored).toBe('initial');
    expect(ngMocks.formatText(first)).toBe('initial');
  });

  it('connects a child rendered before its parent until the first local write', async () => {
    class Params {
      public read(): string {
        return 'original';
      }
    }

    const render = MockRenderFactory('{{ read() }}', ['read']);
    const parent = new Params();
    const child: Params = Object.create(parent);
    const second = render(child);
    const first = render(parent);
    await first.whenStable();

    parent.read = () => 'parent';
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('parent');
    child.read = () => 'child';
    await second.whenStable();
    expect(ngMocks.formatText(second)).toBe('child');
    expect(ngMocks.formatText(first)).toBe('parent');
  });

  it('stubs an inherited callback locally without invoking the class accessors', () => {
    let reads = 0;
    let writes = 0;
    class Params {
      public get callback() {
        reads += 1;
        return () => 'original';
      }

      public set callback(_next: () => string) {
        writes += 1;
      }
    }

    const render = MockRenderFactory('{{ callback() }}', [
      'callback',
    ]);
    const params: Params = Object.create(new Params());
    const fixture = render(params, false);
    const wrapper = fixture.componentInstance;
    const stub = ngMocks.stub(wrapper, 'callback');

    expect(wrapper.callback).toBe(stub);
    expect(reads).toBe(0);
    expect(writes).toBe(0);
  });

  it('schedules a child write through a sealed intermediate class instance', async () => {
    class Params {
      public read(): string {
        return 'parent';
      }
    }

    const render = MockRenderFactory('{{ read() }}', ['read']);
    const parent = Object.seal(new Params());
    const child: Params = Object.create(parent);
    const fixture = render(child);
    await fixture.whenStable();

    child.read = () => 'child';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('child');
    expect(parent.read()).toBe('parent');
  });

  it('keeps the wrapper connected when it stubs an inherited method', async () => {
    class Params {
      public read(): string {
        return 'original';
      }
    }

    const params = new Params();
    const fixture = MockRender('{{ read() }}', params);
    await fixture.whenStable();

    const stub = ngMocks.stub(fixture.componentInstance, 'read');
    expect(params.read).toBe(stub);
    expect(new Params().read()).toBe('original');
    params.read = () => 'next';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('next');
  });

  it('retrieves a callable stub that shadows a scheduled prototype method', async () => {
    class Params {
      public read(): string {
        return 'initial';
      }
    }

    const params = new Params();
    const fixture = MockRender('{{ read() }}', params);
    await fixture.whenStable();

    // The first write replaces the inherited method on this instance.
    const read = () => 'stubbed';
    ngMocks.stubMember(params, 'read', read);
    expect(ngMocks.stub(params, 'read')).toBe(read);
    expect(ngMocks.stub(fixture.componentInstance, 'read')).toBe(
      read,
    );
    expect(new Params().read()).toBe('initial');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('stubbed');

    params.read = () => 'updated';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('updated');
  });

  it('follows changes to a prototype method until the instance replaces it', async () => {
    class Params {
      public label(): string {
        return 'initial';
      }
    }

    const params = new Params();
    const factory = MockRenderFactory('{{ label() }}');
    const fixture = factory(params);
    await fixture.whenStable();

    // Replacing a method on the class does not schedule an instance update.
    Params.prototype.label = () => 'inherited';
    fixture.detectChanges();
    expect(params.label()).toBe('inherited');
    expect(ngMocks.formatText(fixture)).toBe('inherited');

    params.label = () => 'local';
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('local');

    Params.prototype.label = () => 'changed';
    fixture.detectChanges();
    expect(params.label()).toBe('local');
    expect(ngMocks.formatText(fixture)).toBe('local');
  });

  it('keeps a replacement getter when writing to a scheduled prototype method', async () => {
    class Params {
      public label(): string {
        return 'initial';
      }
    }

    const params = new Params();
    const factory = MockRenderFactory('{{ label() }}', ['label']);
    const fixture = factory(params);
    await fixture.whenStable();

    const label = () => 'stubbed';
    const getter = () => label;
    ngMocks.stubMember(params, 'label', getter, 'get');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('stubbed');

    // The retained setter must leave the new getter in place.
    params.label = () => 'written';
    await fixture.whenStable();
    expect(
      Object.getOwnPropertyDescriptor(params, 'label')?.get,
    ).toBe(getter);
    expect(params.label).toBe(label);
    expect(ngMocks.formatText(fixture)).toBe('stubbed');
  });

  it('uses replacement accessors on the class with the params as their receiver', async () => {
    class Params {
      public stored = 'initial';

      public get value(): string {
        return this.stored;
      }

      public set value(next: string) {
        this.stored = next;
      }
    }

    const params = new Params();
    const fixture = MockRender('{{ value }}', params);
    await fixture.whenStable();

    // Both accessors can change after the scheduler starts observing the instance.
    ngMocks.stubMember(
      Params.prototype,
      'value',
      function (this: Params) {
        return 'read:' + this.stored;
      },
      'get',
    );
    ngMocks.stubMember(
      Params.prototype,
      'value',
      function (this: Params, next: string) {
        this.stored = 'write:' + next;
      },
      'set',
    );
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('read:initial');

    params.value = 'updated';
    await fixture.whenStable();
    expect(params.stored).toBe('write:updated');
    expect(ngMocks.formatText(fixture)).toBe('read:write:updated');
  });

  it('shadows a writable field that replaced a prototype accessor', async () => {
    class Params {
      public stored = 'initial';

      public get value(): string {
        return this.stored;
      }

      public set value(next: string) {
        this.stored = next;
      }
    }

    const params = new Params();
    const fixture = MockRender('{{ value }}', params);
    await fixture.whenStable();
    ngMocks.stubMember(Params.prototype, 'value', 'inherited');
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('inherited');

    // The setter is gone. Writing the field should affect only this instance.
    params.value = 'local';
    await fixture.whenStable();
    expect(params.stored).toBe('initial');
    expect(new Params().value).toBe('inherited');
    expect(ngMocks.formatText(fixture)).toBe('local');
  });

  it('uses the params receiver when accessors replace a prototype method', async () => {
    class Params {
      public stored = 'initial';

      public label(): string {
        return this.stored;
      }
    }

    const params = new Params();
    const fixture = MockRender('{{ label() }}', params);
    await fixture.whenStable();
    ngMocks.stubMember(
      Params.prototype,
      'label',
      function (this: Params) {
        return () => 'read:' + this.stored;
      },
      'get',
    );
    ngMocks.stubMember(
      Params.prototype,
      'label',
      function (this: Params, next: () => string) {
        this.stored = next();
      },
      'set',
    );
    fixture.detectChanges();
    expect(ngMocks.formatText(fixture)).toBe('read:initial');

    params.label = () => 'updated';
    await fixture.whenStable();
    expect(params.stored).toBe('updated');
    expect(ngMocks.formatText(fixture)).toBe('read:updated');
  });

  it('retains the current getter when replacing only the instance setter', async () => {
    class Params {
      public get value(): string {
        return 'initial';
      }

      public set value(_next: string) {}
    }

    ngMocks.stubMember(
      Params.prototype,
      'value',
      () => 'original',
      'get',
    );
    const params = new Params();
    const fixture = MockRender('{{ value }}', params);
    await fixture.whenStable();
    ngMocks.stubMember(params, 'value', () => undefined, 'set');
    ngMocks.stubMember(
      Params.prototype,
      'value',
      () => 'updated',
      'get',
    );

    fixture.detectChanges();
    expect(new Params().value).toBe('updated');
    expect(params.value).toBe('original');
    expect(ngMocks.formatText(fixture)).toBe('original');
  });

  it('retains the current setter when replacing only the instance getter', async () => {
    class Params {
      public get value(): string {
        return 'initial';
      }

      public set value(_next: string) {}
    }

    const writes: string[] = [];
    ngMocks.stubMember(
      Params.prototype,
      'value',
      (next: string) => writes.push(next),
      'set',
    );
    const params = new Params();
    const fixture = MockRender('{{ value }}', params);
    await fixture.whenStable();
    ngMocks.stubMember(params, 'value', () => 'local', 'get');
    ngMocks.stubMember(
      Params.prototype,
      'value',
      () => undefined,
      'set',
    );
    params.value = 'updated';
    await fixture.whenStable();

    expect(writes).toEqual(['updated']);
    expect(ngMocks.formatText(fixture)).toBe('local');
  });

  it('keeps the original getter when a copy gains an own setter', async () => {
    class Params {
      public get value(): string {
        return 'original';
      }

      public set value(_next: string) {}
    }

    const params = new Params();
    const fixture = MockRender('{{ value }}', params);
    await fixture.whenStable();
    const copy = ngMocks.stub(new Params(), params);
    ngMocks.stubMember(copy, 'value', () => undefined, 'set');
    ngMocks.stubMember(
      Params.prototype,
      'value',
      () => 'updated',
      'get',
    );

    expect(copy.value).toBe('original');
    expect(params.value).toBe('updated');
  });

  it('keeps the original setter when an inheriting object gains an own getter', async () => {
    const writes: string[] = [];
    class Params {
      public get value(): string {
        return 'original';
      }

      public set value(next: string) {
        writes.push(next);
      }
    }

    const params = new Params();
    const fixture = MockRender('{{ value }}', params);
    await fixture.whenStable();
    const child: Params = Object.create(params);
    ngMocks.stubMember(child, 'value', () => 'local', 'get');
    ngMocks.stubMember(
      Params.prototype,
      'value',
      () => undefined,
      'set',
    );
    child.value = 'updated';
    params.value = 'parent';

    expect(writes).toEqual(['updated']);
    expect(child.value).toBe('local');
  });

  it('lets the instance replace a deleted method', async () => {
    class Params {
      public label(): string {
        return 'initial';
      }
    }

    const params = new Params();
    const fixture = MockRenderFactory('{{ label && label() }}')(
      params,
    );
    await fixture.whenStable();
    Reflect.deleteProperty(Params.prototype, 'label');
    fixture.detectChanges();
    expect(params.label).toBeUndefined();
    expect(ngMocks.formatText(fixture)).toBe('');

    ngMocks.stubMember(params, 'label', () => 'local');
    await fixture.whenStable();
    expect(ngMocks.formatText(fixture)).toBe('local');
  });

  it('keeps a child assignment local after deleting the prototype method', async () => {
    class Params {
      public read(): string {
        return 'original';
      }
    }

    const render = MockRenderFactory('{{ read && read() }}', [
      'read',
    ]);
    const parent = new Params();
    const first = render(parent);
    const child: Params = Object.create(parent);
    const second = render(child);
    await second.whenStable();

    Reflect.deleteProperty(Params.prototype, 'read');
    first.detectChanges();
    child.read = () => 'child';
    await second.whenStable();
    expect(parent.read).toBeUndefined();
    expect(ngMocks.formatText(first)).toBe('');
    expect(ngMocks.formatText(second)).toBe('child');
  });

  it('rejects a local write after the prototype becomes read only', async () => {
    class Params {
      public label(): string {
        return 'initial';
      }
    }

    const params = new Params();
    const fixture = MockRenderFactory('{{ label() }}')(params);
    await fixture.whenStable();
    Object.freeze(Params.prototype);

    expect(() => {
      params.label = () => 'local';
    }).toThrow();
    expect(params.label()).toBe('initial');
    expect(ngMocks.formatText(fixture)).toBe('initial');
  });
});
