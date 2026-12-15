import { Injector } from '@angular/core';

import { getTestBedInjection } from './core.helpers';

const defaultInjector: any = {};

export default (declaration: any, injector: Injector = defaultInjector, notFoundValue?: unknown): any => {
  if (injector === defaultInjector) {
    return getTestBedInjection(declaration);
  }
  try {
    const result = injector.get(declaration, defaultInjector);

    return result === defaultInjector ? notFoundValue : result;
  } catch {
    return notFoundValue;
  }
};
