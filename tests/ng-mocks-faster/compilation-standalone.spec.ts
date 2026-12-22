import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isMockOf, MockBuilder, MockRender, ngMocks } from 'ng-mocks';

@Component({
  selector: 'compilation-label',
  standalone: true,
  template: 'added',
})
class LabelComponent {}

@Component({
  selector: 'compilation-owner',
  standalone: true,
  template: 'original',
})
class OwnerComponent {}

@Component({
  selector: '.compiled-card',
  standalone: true,
  template: 'card',
})
class CardComponent {}

/**
 * An imported child can appear only in the compilation callback.
 * The compiled owner keeps that import. A new shallow build must discover and mock it.
 */
describe('ngMocks.faster:standalone compilation overrides', () => {
  describe('generated selector', () => {
    ngMocks.faster();

    it('reuses the module after MockRender imports its selector wrapper', async () => {
      const builder = MockBuilder(CardComponent);
      const first = await builder;
      expect(ngMocks.formatText(MockRender(CardComponent))).toBe(
        'card',
      );
      TestBed.resetTestingModule();

      expect((await builder) === first).toBe(true);
      expect(ngMocks.formatText(MockRender(CardComponent))).toBe(
        'card',
      );
    });
  });

  describe('compiled module', () => {
    ngMocks.faster();

    it('reuses the overridden selector and import after a reset', async () => {
      let compilations = 0;
      const builder = MockBuilder(
        OwnerComponent,
      ).beforeCompileComponents(bed => {
        compilations += 1;
        bed.overrideComponent(OwnerComponent, {
          set: {
            selector: 'compiled-owner',
            imports: [LabelComponent],
            template: '<compilation-label></compilation-label>',
          },
        });
      });
      const first = await builder;
      TestBed.resetTestingModule();
      expect((await builder) === first).toBe(true);
      expect(compilations).toBe(1);
      const fixture = MockRender(OwnerComponent);
      const owner = ngMocks.find(fixture, 'compiled-owner');
      expect(ngMocks.formatText(owner)).toBe('added');
    });
  });

  describe('new metadata', () => {
    ngMocks.faster();

    it('mocks the late import when building the metadata again', async () => {
      const builder = MockBuilder(
        OwnerComponent,
      ).beforeCompileComponents(bed => {
        bed.overrideComponent(OwnerComponent, {
          set: {
            imports: [LabelComponent],
            template: '<compilation-label></compilation-label>',
          },
        });
      });
      await builder;

      // The first build had no child to mock. The second runs with the active TestBed override.
      TestBed.configureTestingModule(builder.build());
      const fixture = MockRender(OwnerComponent);
      const child = ngMocks.findInstance(fixture, LabelComponent);
      expect(isMockOf(child, LabelComponent)).toBe(true);
    });
  });
});
