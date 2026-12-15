import { Pipe } from '@angular/core';

import collectDeclarations from '../resolve/collect-declarations';

import coreReflectBodyCatch from './core.reflect.body-catch';
import { resolveQueuedValue } from './ng-mocks-template-overrides';

export default (def: any): Pipe & { standalone?: boolean } =>
  coreReflectBodyCatch((arg: any) => {
    const pipe = collectDeclarations(arg).Pipe;
    if (pipe) {
      const name = resolveQueuedValue(arg, 'name', pipe.name);
      return name === pipe.name ? pipe : { ...pipe, name };
    }

    throw new Error('Cannot resolve declarations');
  })(def);
