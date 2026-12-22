import { Component, ɵReflectionCapabilities } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import {
  getTemplateMiddleware,
  rememberTemplateDeclaration,
} from '../common/ng-mocks-template-overrides';

import createWrapper from './func.create-wrapper';
import reflectTemplate, {
  getTemplateMetadata,
} from './func.reflect-template';

/**
 * View Engine matches public input names against competing component selectors.
 * The root compiler uses Ivy. Supply the decorator records for the two actions
 * in mock-render-metadata/selector-alternatives and check the generated aliases.
 */
describe('func.create-wrapper:View Engine selector inputs', () => {
  it('reserves the same private names for bound and unbound factories', () => {
    class PrimaryAction {
      public static readonly decorators = [
        {
          type: Component,
          args: [
            {
              selector: '[variant="primary"][tone="strong"]',
              inputs: ['kind: variant', 'tone', 'label'],
              standalone: false,
              template: '',
            },
          ],
        },
      ];
    }
    class OtherAction {
      public static readonly decorators = [
        {
          type: Component,
          args: [{ selector: '[variant]:not([variant="primary"])' }],
        },
      ];
    }

    TestBed.configureTestingModule({});
    rememberTemplateDeclaration(OtherAction);
    const meta = getTemplateMetadata(PrimaryAction);
    const first = createWrapper(PrimaryAction, meta, [], {});
    reflectTemplate(PrimaryAction, first.privateInputs);
    const second = createWrapper(
      PrimaryAction,
      meta,
      ['variant', 'tone', 'label'],
      {},
    );
    const aliases = first.privateInputs!;
    const target = getTemplateMiddleware(PrimaryAction)!;
    const fields = new ɵReflectionCapabilities().propMetadata(target);

    expect(aliases.size).toBe(2);
    expect(second.privateInputs).toEqual(aliases);
    expect(fields.kind[0].alias).toBe(aliases.get('variant'));
    expect(fields.tone[0].alias).toBe(aliases.get('tone'));
    expect(first.tpl).not.toContain('[variant]');
    expect(second.tpl).toContain(
      `[${aliases.get('variant')}]="this['variant']"`,
    );
    expect(second.tpl).toContain(
      `[${aliases.get('tone')}]="this['tone']"`,
    );
    expect(second.tpl).toContain(`[label]="this['label']"`);
  });
});
