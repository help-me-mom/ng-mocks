import { configFlags } from '../config';

import equalRenderConfigs from './equal-render-configs';

export default (source: Record<string, unknown>, destination: Record<string, unknown>): boolean => {
  for (const key of configFlags) {
    if (destination[key] !== source[key]) {
      return false;
    }
  }

  // An explicit undefined also masks a render default registered after the build.
  return 'render' in source === 'render' in destination && equalRenderConfigs(source.render, destination.render);
};
