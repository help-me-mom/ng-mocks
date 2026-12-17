import equalRenderConfigs from './equal-render-configs';

export default (source: Record<string, unknown>, destination: Record<string, unknown>): boolean => {
  for (const key of [
    'dependency',
    'export',
    'exportAll',
    'shallow',
    'onRoot',
    'precise',
    '__ngMocksMock',
    '__ngMocksKeepModule',
    '__ngMocksUseRecipe',
  ]) {
    if (destination[key] !== source[key]) {
      return false;
    }
  }

  return equalRenderConfigs(source.render, destination.render);
};
