import funcFindDeep from './func.find-deep';
import funcParseTemplate from './func.parse-template';
import { fallbackHide, FallbackInstance } from './func.render-fallback';
import { hideView } from './func.render-view';

export default (instance: object, param?: object) => {
  const template = param ? funcParseTemplate(param) : undefined;

  let result = false;
  funcFindDeep(
    instance,
    tpl => {
      if (!template) {
        return true;
      }

      return tpl.elementRef.nativeElement === template.elementRef.nativeElement;
    },
    vcr => {
      hideView(vcr, template);
      result = true;

      return false;
    },
  );

  if (!result) {
    result = fallbackHide(instance as FallbackInstance, template);
  }

  if (!result) {
    throw new Error('Cannot find path to the TemplateRef');
  }
};
